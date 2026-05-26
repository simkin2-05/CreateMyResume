const MACHINE_TONE_PATTERNS = [
  "proven track record",
  "dynamic professional",
  "results-driven",
  "leveraging",
  "passionate about",
  "cutting-edge",
  "synergy",
  "seamlessly"
];

export class AiDetectionGuardService {
  validateHumanTone(tailoredCvText: string) {
    const lowercaseText = tailoredCvText.toLowerCase();
    const matchedPatterns = MACHINE_TONE_PATTERNS.filter((pattern) =>
      lowercaseText.includes(pattern)
    );
    const aiDetectionScorePercentage = Math.min(
      100,
      Math.round((matchedPatterns.length / MACHINE_TONE_PATTERNS.length) * 100)
    );
    const revisedText = matchedPatterns.reduce(
      (text, pattern) => text.replace(new RegExp(pattern, "gi"), ""),
      tailoredCvText
    );

    return {
      tailoredCvText: revisedText.replace(/\s{2,}/g, " ").trim(),
      aiDetectionScorePercentage
    };
  }
}
