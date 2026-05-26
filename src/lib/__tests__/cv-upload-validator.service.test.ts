import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/app-error";
import { CvUploadValidatorService } from "@/lib/services/cv-upload-validator.service";

describe("CvUploadValidatorService", () => {
  const service = new CvUploadValidatorService();

  it("accepts supported PDF uploads", () => {
    expect(() =>
      service.validateCvUpload("candidate.pdf", "application/pdf", 1024)
    ).not.toThrow();
  });

  it("rejects unsupported file types with a user-safe error", () => {
    expect(() =>
      service.validateCvUpload("candidate.txt", "text/plain", 1024)
    ).toThrow(AppError);
  });

  it("rejects files above the configured 10 MB limit", () => {
    expect(() =>
      service.validateCvUpload("candidate.pdf", "application/pdf", 11 * 1024 * 1024)
    ).toThrow(/larger than 10 MB/);
  });
});
