import type { MatchScoreReport, VacancyFacts } from "@/lib/types/job-match";

const MAX_SOURCE_LINES = 22;

export class CvTailoringService {
  tailorCvText(
    parsedCvText: string,
    vacancyFacts: VacancyFacts,
    matchScoreReport: MatchScoreReport
  ) {
    const sourceLines = this.extractCvSourceLines(parsedCvText);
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
      .slice(0, MAX_SOURCE_LINES);
    const fallbackLines = sourceLines.slice(0, MAX_SOURCE_LINES);
    const selectedLines = relevantLines.length > 0 ? relevantLines : fallbackLines;

    return [
      vacancyFacts.jobTitle,
      "",
      "Professional profile",
      this.buildProfessionalProfile(vacancyFacts, matchScoreReport),
      "",
      "Core skills aligned to this role",
      ...this.buildSkillLines(matchScoreReport),
      "",
      "Relevant experience and achievements",
      ...selectedLines.map((line) => `- ${line}`),
      "",
      "Source CV notes",
      "This tailored CV is assembled only from facts extracted from the stored CV. Review the final PDF before submitting."
    ].join("\n");
  }

  private buildProfessionalProfile(
    vacancyFacts: VacancyFacts,
    matchScoreReport: MatchScoreReport
  ) {
    const alignedSkills = matchScoreReport.alignedSkills.slice(0, 6).join(", ");

    if (!alignedSkills) {
      return `Candidate profile tailored for ${vacancyFacts.jobTitle}, with emphasis placed on directly evidenced experience from the uploaded CV.`;
    }

    return `Candidate profile tailored for ${vacancyFacts.jobTitle}, emphasizing evidenced experience in ${alignedSkills}.`;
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

  private extractMeaningfulTerms(text: string) {
    return text
      .toLowerCase()
      .split(/[^a-z0-9+#.]+/)
      .filter((token) => token.length >= 5);
  }

  private calculateLineRelevance(line: string, priorityTerms: string[]) {
    const lowercaseLine = line.toLowerCase();
    return priorityTerms.reduce(
      (score, term) => score + (lowercaseLine.includes(term) ? 1 : 0),
      0
    );
  }
}
