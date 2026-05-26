export type VacancyFacts = {
  sourceUrl: string;
  jobTitle: string;
  requiredSkills: string[];
  desiredQualifications: string[];
  yearsOfExperience?: number;
  keyResponsibilities: string[];
  statedPreferences: string[];
};

export type MatchScoreReport = {
  scorePercentage: number;
  thresholdPercentage: number;
  isMatch: boolean;
  alignedSkills: string[];
  missingSkills: string[];
  missingQualifications: string[];
  matchedResponsibilities: string[];
  experienceGap?: string;
};

export type TailoredCvResult = {
  documentId: string;
  jobTitle: string;
  tailoredCvText: string;
  generatedAt: string;
  aiDetectionScorePercentage: number;
  downloadUrl: string;
};
