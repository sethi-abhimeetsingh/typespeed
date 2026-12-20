export function buildCoachPrompt({ passage = "", typedText = "", wpm = 0, accuracy = 0, problemKeys = [] } = {}) {
  const keysLine =
    Array.isArray(problemKeys) && problemKeys.length
      ? `Problem keys: ${problemKeys
          .slice(0, 5)
          .map((k) => (typeof k === "string" ? k : k?.key || k?.char || ""))
          .filter(Boolean)
          .join(", ")}`
      : null;

  return [
    "You are a concise, technical typing coach.",
    "Analyze the user's typing test and return strict JSON only (no markdown fences):",
    '{"weakestKeys":["a","s","d"],"tip":"one short actionable drill"}',
    "Rules for weakestKeys: array of up to 3 single-character keys most responsible for errors.",
    "Rules for tip: one short, specific, actionable drill that:",
    "1) References the exact finger, hand, or keyboard row (e.g., left ring finger, top row) or a common bigram/trigram mistake involving the missed keys.",
    "2) Includes a concrete 30-second repeat pattern (e.g., alternating the missed key with its home-row neighbor like 'f-r-f-r' or a short bigram loop) instead of generic advice.",
    `WPM: ${wpm}, Accuracy: ${accuracy}%`,
    keysLine,
    `Passage: ${passage}`,
    `Typed: ${typedText}`
  ]
    .filter(Boolean)
    .join("\n");
}
