import type { MatchScoreReport, VacancyFacts } from "@/lib/types/job-match";

const MAX_SOURCE_LINES = 22;
const MAX_RESUME_BULLETS = 8;

export class CvTailoringService {
  tailorCvText(
    parsedCvText: string,
    vacancyFacts: VacancyFacts,
    matchScoreReport: MatchScoreReport
  ) {
    const sourceLines = this.extractCvSourceLines(parsedCvText);
    const candidateName = this.extractCandidateName(sourceLines);
    const contactDetails = this.extractContactDetails(parsedCvText);
    const priorityTerms = [
      ...vacancyFacts.requiredSkills,
      ...vacancyFacts.keyResponsibilities.flatMap((line) =>
        this.extractMeaningfulTerms(line)
      )
    ].map((term) => term.toLowerCase());
    const rankedLines = sourceLines
      .map((line) => ({
        line,
        score: this.calculateLineRelevance(line, priorityTerms)
      }))
      .sort((first, second) => second.score - first.score);
    const relevantLines = rankedLines
      .filter((item) => item.score > 0)
      .map((item) => item.line)
      .slice(0, MAX_RESUME_BULLETS);
    const fallbackLines = sourceLines
      .filter((line) => !this.looksLikeContactLine(line))
      .slice(0, MAX_RESUME_BULLETS);
    const selectedLines = relevantLines.length > 0 ? relevantLines : fallbackLines;

    return [
      candidateName || "Tailored CV",
      contactDetails,
      `Target role: ${vacancyFacts.jobTitle}`,
      "",
      "Professional Summary",
      this.buildProfessionalSummary(vacancyFacts, matchScoreReport, selectedLines),
      "",
      "Relevant Skills",
      ...this.buildSkillLines(matchScoreReport),
      "",
      "Experience Matched to the Role",
      ...selectedLines.map((line) => `- ${this.normalizeBulletText(line)}`),
      "",
      ...this.buildQualificationSection(matchScoreReport, parsedCvText)
    ]
      .filter((line) => line !== undefined && line !== null)
      .join("\n")
      .replace(/\n{3,}/g, "\n\n");
  }

  private buildProfessionalSummary(
    vacancyFacts: VacancyFacts,
    matchScoreReport: MatchScoreReport,
    selectedLines: string[]
  ) {
    const alignedSkills = matchScoreReport.alignedSkills.slice(0, 6).join(", ");
    const evidenceSentence = selectedLines[0]
      ? `Most relevant CV evidence includes ${this.normalizeBulletText(selectedLines[0]).replace(/\.$/, "")}.`
      : "The resume below is limited to experience evidenced in the uploaded CV.";

    if (!alignedSkills) {
      return `Professional background aligned to ${vacancyFacts.jobTitle}. ${evidenceSentence}`;
    }

    return `Professional background aligned to ${vacancyFacts.jobTitle}, with CV-backed experience in ${alignedSkills}. ${evidenceSentence}`;
  }

  private buildSkillLines(matchScoreReport: MatchScoreReport) {
    if (matchScoreReport.alignedSkills.length === 0) {
      return ["- Relevant skills are drawn from the uploaded CV evidence below."];
    }

    return matchScoreReport.alignedSkills.map((skill) => `- ${skill}`);
  }

  private extractCvSourceLines(parsedCvText: string) {
    return parsedCvText
      .split(/\n|(?<=[.!?])\s+/)
      .map((line) => line.replace(/^[-*•]\s*/, "").trim())
      .filter((line) => line.length >= 12)
      .filter((line) => !/^\d+$/.test(line));
  }

  private extractCandidateName(sourceLines: string[]) {
    return sourceLines.find(
      (line) =>
        line.length <= 60 &&
        !this.looksLikeContactLine(line) &&
        !/[.!?:]/.test(line) &&
        line.split(/\s+/).length <= 5
    );
  }

  private extractContactDetails(parsedCvText: string) {
    const email = parsedCvText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
    const phone = parsedCvText.match(/(?:\+?\d[\d\s().-]{7,}\d)/)?.[0];

    return [email, phone].filter(Boolean).join(" | ");
  }

  private extractMeaningfulTerms(text: string) {
    return text
      .toLowerCase()
      .split(/[^a-z0-9+#.]+/)
      .filter((token) => token.length >= 5);
  }

  private calculateLineRelevance(line: string, priorityTerms: string[]) {
    const lowercaseLine = line.toLowerCase();
    return priorityTerms.reduce(
      (score, term) => score + (this.containsTerm(lowercaseLine, term) ? 1 : 0),
      0
    );
  }

  private buildQualificationSection(
    matchScoreReport: MatchScoreReport,
    parsedCvText: string
  ) {
    const qualificationLines = this.extractCvSourceLines(parsedCvText)
      .filter((line) => /degree|diploma|certif|bachelor|master|mba|phd/i.test(line))
      .slice(0, 4);

    if (
      qualificationLines.length === 0 &&
      matchScoreReport.missingQualifications.length === 0
    ) {
      return [];
    }

    return [
      "Education and Certifications",
      ...(qualificationLines.length > 0
        ? qualificationLines.map((line) => `- ${this.normalizeBulletText(line)}`)
        : ["- No directly matching qualification was detected in the uploaded CV."])
    ];
  }

  private looksLikeContactLine(line: string) {
    return /@|https?:\/\/|linkedin\.com|\+?\d[\d\s().-]{7,}\d/i.test(line);
  }

  private normalizeBulletText(line: string) {
    const normalizedLine = line.replace(/\s+/g, " ").trim();
    return /[.!?]$/.test(normalizedLine) ? normalizedLine : `${normalizedLine}.`;
  }

  private containsTerm(lowercaseText: string, term: string) {
    const escapedTerm = term.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    if (/^[a-z0-9]+$/i.test(term)) {
      return new RegExp(`(^|[^a-z0-9])${escapedTerm}([^a-z0-9]|$)`, "i").test(
        lowercaseText
      );
    }

    return lowercaseText.includes(term.toLowerCase());
  }
}
