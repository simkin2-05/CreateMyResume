import * as cheerio from "cheerio";
import { AppError } from "@/lib/app-error";
import type { VacancyFacts } from "@/lib/types/job-match";

const SKILL_CATALOG = [
  "accessibility",
  "agile",
  "analytics",
  "aws",
  "azure",
  "c#",
  "communication",
  "css",
  "data analysis",
  "docker",
  "excel",
  "figma",
  "gdpr",
  "git",
  "go",
  "graphql",
  "html",
  "java",
  "javascript",
  "kubernetes",
  "leadership",
  "machine learning",
  "marketing",
  "next.js",
  "node.js",
  "product management",
  "project management",
  "python",
  "react",
  "sales",
  "sql",
  "typescript",
  "ux"
];

export class VacancyScrapeService {
  async extractVacancyFacts(jobVacancyUrl: string): Promise<VacancyFacts> {
    const url = this.validateJobVacancyUrl(jobVacancyUrl);
    const response = await this.fetchVacancyPage(url);
    const html = await response.text();
    const $ = cheerio.load(html);

    $("script, style, noscript, svg").remove();

    const visibleText = $("body").text().replace(/\s+/g, " ").trim();
    const lineText = $("body")
      .text()
      .split(/\n+/)
      .map((line) => line.replace(/\s+/g, " ").trim())
      .filter((line) => line.length > 0);

    if (visibleText.length < 120) {
      throw new AppError(
        "vacancy-scrape-failed",
        "We were unable to retrieve the job details from that page. Please try a different link or paste the vacancy text directly.",
        422,
        { jobVacancyUrl }
      );
    }

    return {
      sourceUrl: url.toString(),
      jobTitle: this.extractJobTitle($),
      requiredSkills: this.extractRequiredSkills(visibleText),
      desiredQualifications: this.extractQualifications(visibleText),
      yearsOfExperience: this.extractYearsOfExperience(visibleText),
      keyResponsibilities: this.extractRelevantLines(lineText, [
        "responsibilities",
        "responsibility",
        "you will",
        "duties",
        "deliver",
        "build",
        "manage"
      ]),
      statedPreferences: this.extractRelevantLines(lineText, [
        "preferred",
        "nice to have",
        "advantage",
        "desirable",
        "bonus"
      ])
    };
  }

  validateJobVacancyUrl(jobVacancyUrl: string) {
    try {
      const url = new URL(jobVacancyUrl);

      if (!["http:", "https:"].includes(url.protocol)) {
        throw new Error("Unsupported protocol.");
      }

      return url;
    } catch {
      throw new AppError(
        "invalid-job-vacancy-url",
        "The job vacancy URL you entered could not be reached. Please check the link and try again.",
        400,
        { jobVacancyUrl }
      );
    }
  }

  private async fetchVacancyPage(url: URL) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          "user-agent":
            "CreateMyResume/1.0 (+https://github.com/simkin2-05/CreateMyResume)"
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      return response;
    } catch (error) {
      throw new AppError(
        "job-vacancy-url-unreachable",
        "The job vacancy URL you entered could not be reached. Please check the link and try again.",
        400,
        {
          jobVacancyUrl: url.toString(),
          scrapeError: error instanceof Error ? error.message : "unknown"
        }
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  private extractJobTitle($: cheerio.CheerioAPI) {
    const heading = $("h1").first().text().trim();
    const openGraphTitle = $('meta[property="og:title"]').attr("content");
    const documentTitle = $("title").first().text().trim();

    return heading || openGraphTitle || documentTitle || "Target Role";
  }

  private extractRequiredSkills(visibleText: string) {
    const lowercaseText = visibleText.toLowerCase();
    return SKILL_CATALOG.filter((skill) => lowercaseText.includes(skill));
  }

  private extractQualifications(visibleText: string) {
    const qualificationMatches = visibleText.match(
      /\b(?:bachelor'?s?|master'?s?|degree|diploma|certification|certified|mba|phd)\b[^.]{0,80}/gi
    );

    return [...new Set(qualificationMatches ?? [])].slice(0, 8);
  }

  private extractYearsOfExperience(visibleText: string) {
    const matches = [...visibleText.matchAll(/(\d+)\+?\s*(?:years|yrs)/gi)];

    if (matches.length === 0) {
      return undefined;
    }

    return Math.max(
      ...matches.map((match) => Number.parseInt(match[1] ?? "0", 10))
    );
  }

  private extractRelevantLines(lines: string[], signals: string[]) {
    const selectedLines = lines.filter((line) => {
      const lowercaseLine = line.toLowerCase();
      return signals.some((signal) => lowercaseLine.includes(signal));
    });

    return [...new Set(selectedLines)]
      .filter((line) => line.length >= 20)
      .slice(0, 8);
  }
}
