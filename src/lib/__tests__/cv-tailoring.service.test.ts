import { describe, expect, it } from "vitest";
import { CvTailoringService } from "@/lib/services/cv-tailoring.service";
import type { MatchScoreReport, VacancyFacts } from "@/lib/types/job-match";

describe("CvTailoringService", () => {
  const service = new CvTailoringService();

  it("builds a role-specific resume from matched CV evidence", () => {
    const vacancyFacts: VacancyFacts = {
      sourceUrl: "https://example.com/jobs/quality-manager",
      jobTitle: "Quality Manager",
      requiredSkills: ["leadership", "communication", "project management"],
      desiredQualifications: [],
      yearsOfExperience: 5,
      keyResponsibilities: [
        "You will manage quality operations and communicate release readiness."
      ],
      statedPreferences: []
    };
    const matchScoreReport: MatchScoreReport = {
      scorePercentage: 85,
      thresholdPercentage: 60,
      isMatch: true,
      alignedSkills: ["leadership", "communication", "project management"],
      missingSkills: [],
      missingQualifications: [],
      matchedResponsibilities: vacancyFacts.keyResponsibilities
    };

    const tailoredCvText = service.tailorCvText(
      [
        "Gopi Kistasami",
        "gopi@example.com",
        "Quality lead with 7 years of project management experience.",
        "Led release readiness reviews and communicated risks to stakeholders.",
        "Managed quality operations across multiple product teams."
      ].join("\n"),
      vacancyFacts,
      matchScoreReport
    );

    expect(tailoredCvText).toContain("Target role: Quality Manager");
    expect(tailoredCvText).toContain("Professional Summary");
    expect(tailoredCvText).toContain("Experience Matched to the Role");
    expect(tailoredCvText).not.toContain("Candidate profile tailored");
    expect(tailoredCvText).not.toContain("Sign in");
  });
});
