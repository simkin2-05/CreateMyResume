import { MIN_MATCH_SCORE_THRESHOLD } from "@/lib/constants";
import type { MatchScoreReport, VacancyFacts } from "@/lib/types/job-match";

export class JobMatchAnalyserService {
  calculateMatchScore(
    parsedCvText: string,
    vacancyFacts: VacancyFacts
  ): MatchScoreReport {
    const lowercaseCvText = parsedCvText.toLowerCase();
    const alignedSkills = vacancyFacts.requiredSkills.filter((skill) =>
      lowercaseCvText.includes(skill.toLowerCase())
    );
    const missingSkills = vacancyFacts.requiredSkills.filter(
      (skill) => !alignedSkills.includes(skill)
    );
    const missingQualifications = vacancyFacts.desiredQualifications.filter(
      (qualification) => !this.hasQualificationMatch(lowercaseCvText, qualification)
    );
    const matchedResponsibilities = vacancyFacts.keyResponsibilities.filter(
      (responsibility) =>
        this.hasKeywordOverlap(lowercaseCvText, responsibility.toLowerCase())
    );
    const experienceGap = this.calculateExperienceGap(
      parsedCvText,
      vacancyFacts.yearsOfExperience
    );
    const skillScore = this.calculateRatioScore(
      alignedSkills.length,
      vacancyFacts.requiredSkills.length
    );
    const qualificationScore = this.calculateRatioScore(
      vacancyFacts.desiredQualifications.length - missingQualifications.length,
      vacancyFacts.desiredQualifications.length
    );
    const responsibilityScore = this.calculateRatioScore(
      matchedResponsibilities.length,
      vacancyFacts.keyResponsibilities.length
    );
    const experienceScore = experienceGap ? 0 : 100;
    const scorePercentage = Math.round(
      skillScore * 0.45 +
        qualificationScore * 0.2 +
        responsibilityScore * 0.2 +
        experienceScore * 0.15
    );

    return {
      scorePercentage,
      thresholdPercentage: MIN_MATCH_SCORE_THRESHOLD,
      isMatch: scorePercentage >= MIN_MATCH_SCORE_THRESHOLD,
      alignedSkills,
      missingSkills,
      missingQualifications,
      matchedResponsibilities,
      experienceGap
    };
  }

  private calculateRatioScore(matchedCount: number, totalCount: number) {
    if (totalCount === 0) {
      return 100;
    }

    return Math.round((matchedCount / totalCount) * 100);
  }

  private hasQualificationMatch(
    lowercaseCvText: string,
    qualification: string
  ) {
    return qualification
      .toLowerCase()
      .split(/[^a-z0-9+#.]+/)
      .filter((token) => token.length > 3)
      .some((token) => lowercaseCvText.includes(token));
  }

  private hasKeywordOverlap(lowercaseCvText: string, lowercaseText: string) {
    const meaningfulTokens = lowercaseText
      .split(/[^a-z0-9+#.]+/)
      .filter((token) => token.length > 4);

    return meaningfulTokens.some((token) => lowercaseCvText.includes(token));
  }

  private calculateExperienceGap(
    parsedCvText: string,
    requiredYearsOfExperience?: number
  ) {
    if (!requiredYearsOfExperience) {
      return undefined;
    }

    const cvExperienceMatches = [
      ...parsedCvText.matchAll(/(\d+)\+?\s*(?:years|yrs)/gi)
    ];
    const highestCvExperience = Math.max(
      0,
      ...cvExperienceMatches.map((match) =>
        Number.parseInt(match[1] ?? "0", 10)
      )
    );

    if (highestCvExperience >= requiredYearsOfExperience) {
      return undefined;
    }

    return `The vacancy asks for ${requiredYearsOfExperience}+ years of experience, while the uploaded CV explicitly shows ${highestCvExperience || "no"} years.`;
  }
}
