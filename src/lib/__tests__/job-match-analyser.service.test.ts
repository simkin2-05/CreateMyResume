import { describe, expect, it } from "vitest";
import { JobMatchAnalyserService } from "@/lib/services/job-match-analyser.service";
import type { VacancyFacts } from "@/lib/types/job-match";

const vacancyFacts: VacancyFacts = {
  sourceUrl: "https://example.com/job",
  jobTitle: "Senior Frontend Engineer",
  requiredSkills: ["react", "typescript", "accessibility"],
  desiredQualifications: ["degree in computer science"],
  yearsOfExperience: 5,
  keyResponsibilities: ["Build accessible React applications"],
  statedPreferences: []
};

describe("JobMatchAnalyserService", () => {
  const service = new JobMatchAnalyserService();

  it("marks a CV as a match when enough requirements are evidenced", () => {
    const report = service.calculateMatchScore(
      "Frontend engineer with 6 years of React, TypeScript and accessibility experience. Degree in computer science.",
      vacancyFacts
    );

    expect(report.isMatch).toBe(true);
    expect(report.alignedSkills).toEqual([
      "react",
      "typescript",
      "accessibility"
    ]);
    expect(report.experienceGap).toBeUndefined();
  });

  it("returns gap details when the CV is below threshold", () => {
    const report = service.calculateMatchScore(
      "Marketing coordinator with 2 years of campaign experience.",
      vacancyFacts
    );

    expect(report.isMatch).toBe(false);
    expect(report.missingSkills).toContain("react");
    expect(report.experienceGap).toContain("5+ years");
  });
});
