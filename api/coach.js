import { buildCoachPrompt } from "../prompts.js";

const MODEL = "gemini-2.5-flash";

function extractTopKeys(problemKeys) {
  if (!Array.isArray(problemKeys)) return [];
  return problemKeys
    .map((item) => (typeof item === "string" ? item : item?.key || item?.char || item?.label || ""))
    .filter((k) => typeof k === "string" && k.length > 0)
    .slice(0, 3);
}

function buildFallback(problemKeys, debug) {
  const weakestKeys = extractTopKeys(problemKeys);
  const formattedKeys = weakestKeys.map((k) => (k === " " ? "space" : `'${k}'`)).join(", ");
  const tip = weakestKeys.length
    ? `Slow down slightly on ${formattedKeys} and practice clean, deliberate finger placement on those keys.`
    : "Focus on steady rhythm and accuracy over raw speed for your next run.";

  return {
    weakestKeys,
    tip,
    source: "fallback",
    debug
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

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: "Missing GEMINI_API_KEY" });

  const body = req.body || {};

  try {
    const prompt = buildCoachPrompt(body);
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(key)}`,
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
      return res.status(200).json(
        buildFallback(body.problemKeys, {
          reason: "gemini_http_error",
          status: r.status
        })
      );
    }

    const data = await r.json();
    const text = extractPartsText(data);
    const parsed = parseCoachJson(text);

    if (!parsed) {
      return res.status(200).json(
        buildFallback(body.problemKeys, {
          reason: text ? "non_json_response" : "empty_response",
          finishReason: data?.candidates?.[0]?.finishReason || null
        })
      );
    }

    return res.status(200).json({
      weakestKeys: parsed.weakestKeys,
      tip: parsed.tip,
      source: "gemini"
    });
  } catch {
    return res.status(200).json(
      buildFallback(body.problemKeys, {
        reason: "request_failed"
      })
    );
  }
}
