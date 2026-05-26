import { afterEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/app-error";
import { VacancyScrapeService } from "@/lib/services/vacancy-scrape.service";

describe("VacancyScrapeService", () => {
  const service = new VacancyScrapeService();

  afterEach(() => {
    vi.unstubAllGlobals();
  });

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

  it("rejects authentication pages instead of treating them as job adverts", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          `
            <html>
              <head><title>Sign in</title></head>
              <body>
                <h1>Sign in</h1>
                <p>Continue with Google or create account. Forgot password?</p>
                <p>This page contains ongoing session information and account access text.</p>
              </body>
            </html>
          `,
          { status: 200 }
        )
      )
    );

    await expect(
      service.extractVacancyFacts("https://example.com/login")
    ).rejects.toThrow(/public vacancy link/);
  });

  it("extracts skills using word boundaries", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          `
            <html>
              <head><title>Quality Manager Job</title></head>
              <body>
                <h1>Quality Manager</h1>
                <section>
                  <h2>Requirements</h2>
                  <p>5 years of experience in leadership, communication and project management.</p>
                </section>
                <section>
                  <h2>Responsibilities</h2>
                  <p>You will manage quality operations and handle ongoing process improvement.</p>
                </section>
                <p>Apply for this role if your skills match the position.</p>
              </body>
            </html>
          `,
          { status: 200 }
        )
      )
    );

    const vacancyFacts = await service.extractVacancyFacts(
      "https://example.com/jobs/quality-manager"
    );

    expect(vacancyFacts.requiredSkills).toContain("leadership");
    expect(vacancyFacts.requiredSkills).not.toContain("go");
  });
});
