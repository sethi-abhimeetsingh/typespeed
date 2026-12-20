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
    "You are a concise typing coach.",
    "Analyze the user's typing test and return strict JSON only (no markdown fences):",
    '{"weakestKeys":["a","s","d"],"tip":"one short actionable drill"}',
    `WPM: ${wpm}, Accuracy: ${accuracy}%`,
    keysLine,
    `Passage: ${passage}`,
    `Typed: ${typedText}`
  ]
    .filter(Boolean)
    .join("\n");
}
