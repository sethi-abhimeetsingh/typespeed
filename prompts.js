export function buildCoachPrompt({ passage, typedText, wpm, accuracy }) {
  return [
    "You are a concise typing coach.",
    "Analyze the user's typing test and return strict JSON only:",
    '{"weakestKeys":["a","s","d"],"tip":"one short actionable drill"}',
    `WPM: ${wpm}, Accuracy: ${accuracy}%`,
    `Passage: ${passage}`,
    `Typed: ${typedText}`
  ].join("\n");
}
