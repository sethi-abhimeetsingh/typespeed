import { buildCoachPrompt } from "../prompts.js";

const MODELS = ["gemini-2.5-flash", "gemini-2.0-flash"];

function extractTopKeys(problemKeys) {
  if (!Array.isArray(problemKeys)) return [];
  return problemKeys
    .map((item) => (typeof item === "string" ? item : item?.key || item?.char || item?.label || ""))
    .filter((k) => typeof k === "string" && k.length > 0)
    .slice(0, 3);
}

function buildFallback(problemKeys, error) {
  const weakestKeys = extractTopKeys(problemKeys);
  const formattedKeys = weakestKeys.map((k) => (k === " " ? "space" : `'${k}'`)).join(", ");
  const tip = weakestKeys.length
    ? `Slow down slightly on ${formattedKeys} and practice clean, deliberate finger placement on those keys.`
    : "Focus on steady rhythm and accuracy over raw speed for your next run.";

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
    .map((part) => (typeof part?.text === "string" ? part.text : ""))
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
    if (!parsed || typeof parsed !== "object") return null;
    const weakestKeys = Array.isArray(parsed.weakestKeys) ? parsed.weakestKeys.slice(0, 3) : [];
    const tip = typeof parsed.tip === "string" ? parsed.tip.trim() : "";
    if (!tip) return null;
    return { weakestKeys, tip };
  } catch {
    return null;
  }
}

async function callGemini(model, apiKey, prompt) {
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          maxOutputTokens: 300,
          responseMimeType: "application/json"
        }
      })
    }
  );

  if (!r.ok) {
    return { error: `Gemini ${model} returned HTTP ${r.status}` };
  }

  const data = await r.json();
  const text = extractPartsText(data);
  const parsed = parseCoachJson(text);

  if (!parsed) {
    return {
      error: text
        ? `Gemini ${model} returned non-JSON output`
        : `Gemini ${model} returned empty output`
    };
  }

  return { parsed, model };
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: "Missing GEMINI_API_KEY" });

  const body = req.body || {};
  const prompt = buildCoachPrompt(body);
  let lastError = "Gemini request failed";

  for (const model of MODELS) {
    try {
      const result = await callGemini(model, key, prompt);
      if (result.parsed) {
        return res.status(200).json({
          weakestKeys: result.parsed.weakestKeys,
          tip: result.parsed.tip,
          source: "gemini",
          model: result.model
        });
      }
      lastError = result.error;
    } catch {
      lastError = `Gemini ${model} request failed`;
    }
  }

  return res.status(200).json(buildFallback(body.problemKeys, lastError));
}
