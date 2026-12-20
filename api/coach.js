import { buildCoachPrompt } from "../prompts.js";

const MODEL = "gemini-2.5-flash";
const DEFAULT_FALLBACK_KEYS = ["a", "s", "d"];

function normalizeKeys(rawKeys, limit = 3) {
  if (!Array.isArray(rawKeys)) return [];
  const seen = new Set();
  const keys = [];
  for (const item of rawKeys) {
    const key =
      typeof item === "string"
        ? item
        : item?.key || item?.char || item?.label || "";
    if (typeof key !== "string") continue;
    const normalized = key.length === 1 ? key : key.trim();
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    keys.push(normalized);
    if (keys.length >= limit) break;
  }
  return keys;
}

function buildFallback(problemKeys, error) {
  const extracted = normalizeKeys(problemKeys, 3);
  const weakestKeys = extracted.length ? extracted : DEFAULT_FALLBACK_KEYS;
  const formattedKeys = extracted
    .map((k) => (k === " " ? "space" : `'${k}'`))
    .join(", ");
  const tip = extracted.length
    ? `Slow down slightly on ${formattedKeys} and drill clean, deliberate finger placement.`
    : "Focus on steady rhythm and clean home-row accuracy before pushing speed.";

  return {
    weakestKeys,
    tip,
    source: "fallback",
    error: error || "Gemini coach unavailable"
  };
}

function extractPartsText(data) {
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return "";
  return parts
    .filter((part) => !part?.thought && typeof part?.text === "string")
    .map((part) => part.text)
    .join("")
    .trim();
}

function parseCoachJson(text) {
  if (!text) return null;
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    if (!Array.isArray(parsed.weakestKeys)) return null;
    const weakestKeys = normalizeKeys(parsed.weakestKeys, 3);
    const tip = typeof parsed.tip === "string" ? parsed.tip.trim() : "";
    if (!tip) return null;
    return { weakestKeys, tip };
  } catch {
    return null;
  }
}

async function callGemini(apiKey, prompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        maxOutputTokens: 300,
        responseMimeType: "application/json"
      }
    })
  });

  if (!r.ok) {
    return { error: `Gemini ${MODEL} returned HTTP ${r.status}` };
  }

  const data = await r.json();
  const text = extractPartsText(data);
  if (!text) {
    return { error: `Gemini ${MODEL} returned empty output` };
  }

  const parsed = parseCoachJson(text);
  if (!parsed) {
    return { error: `Gemini ${MODEL} returned invalid JSON` };
  }

  return { parsed };
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: "Missing GEMINI_API_KEY" });

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const prompt = buildCoachPrompt(body);

  try {
    const result = await callGemini(key, prompt);
    if (result.parsed) {
      return res.status(200).json({
        weakestKeys: result.parsed.weakestKeys,
        tip: result.parsed.tip,
        source: "gemini"
      });
    }
    return res.status(200).json(buildFallback(body.problemKeys, result.error));
  } catch {
    return res.status(200).json(buildFallback(body.problemKeys, `Gemini ${MODEL} request failed`));
  }
}
