import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/app-error";
import { VacancyScrapeService } from "@/lib/services/vacancy-scrape.service";

describe("VacancyScrapeService", () => {
  const service = new VacancyScrapeService();

  it("accepts public HTTP and HTTPS URLs", () => {
    expect(service.validateJobVacancyUrl("https://example.com/jobs/1").host).toBe(
      "example.com"
    );
  });

  it("rejects non-web URL protocols", () => {
    expect(() => service.validateJobVacancyUrl("file:///etc/passwd")).toThrow(
      AppError
    );
  });
});
