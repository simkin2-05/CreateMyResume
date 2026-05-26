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

const JOB_CONTENT_SIGNALS = [
  "job",
  "role",
  "position",
  "responsibilities",
  "requirements",
  "qualifications",
  "experience",
  "skills",
  "apply"
];

const AUTH_WALL_SIGNALS = [
  "sign in",
  "signin",
  "log in",
  "login",
  "join now",
  "create account",
  "forgot password",
  "continue with google"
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

    if (visibleText.length < 120 || this.looksLikeAuthenticationPage($, visibleText)) {
      throw new AppError(
        "vacancy-scrape-failed",
        "We were unable to retrieve job details from that page. It may require sign-in or may not be a public job posting. Please try a public vacancy link.",
        422,
        { jobVacancyUrl }
      );
    }

    const vacancyFacts = {
      sourceUrl: url.toString(),
      jobTitle: this.extractJobTitle($, visibleText),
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

    if (!this.hasEnoughJobContent(vacancyFacts, visibleText)) {
      throw new AppError(
        "vacancy-content-insufficient",
        "That page does not contain enough job-posting detail to tailor a CV. Please use a public job advert with requirements and responsibilities.",
        422,
        { jobVacancyUrl, extractedTitle: vacancyFacts.jobTitle }
      );
    }

    return vacancyFacts;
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

  private looksLikeAuthenticationPage($: cheerio.CheerioAPI, visibleText: string) {
    const lowercaseText = visibleText.toLowerCase();
    const titleText = $("title").first().text().trim().toLowerCase();
    const headingText = $("h1").first().text().trim().toLowerCase();
    const authSignalCount = AUTH_WALL_SIGNALS.filter((signal) =>
      lowercaseText.includes(signal)
    ).length;
    const jobSignalCount = JOB_CONTENT_SIGNALS.filter((signal) =>
      lowercaseText.includes(signal)
    ).length;

    return (
      ["sign in", "log in", "login"].includes(titleText) ||
      ["sign in", "log in", "login"].includes(headingText) ||
      (authSignalCount >= 2 && jobSignalCount < 4)
    );
  }

  private extractJobTitle($: cheerio.CheerioAPI, visibleText: string) {
    const structuredTitle =
      $('[data-testid*="job-title" i]').first().text().trim() ||
      $('[class*="job-title" i]').first().text().trim() ||
      $('[class*="posting-headline" i]').first().text().trim();
    const heading = $("h1").first().text().trim();
    const openGraphTitle = $('meta[property="og:title"]').attr("content")?.trim();
    const documentTitle = $("title").first().text().trim();
    const rawTitle =
      structuredTitle || heading || openGraphTitle || documentTitle || "Target Role";
    const cleanedTitle = rawTitle
      .replace(/\s+/g, " ")
      .replace(/\s*[-|]\s*(apply|jobs?|careers?|linkedin|indeed).*/i, "")
      .replace(/\b(sign in|log in|login)\b/gi, "")
      .trim();

    if (cleanedTitle.length >= 4) {
      return cleanedTitle;
    }

    const roleMatch = visibleText.match(
      /\b(?:job title|role|position)\s*[:\-]\s*([A-Z][A-Za-z0-9 /&,+#.-]{3,80})/
    );

    return roleMatch?.[1]?.trim() || "Target Role";
  }

  private extractRequiredSkills(visibleText: string) {
    const lowercaseText = visibleText.toLowerCase();
    return SKILL_CATALOG.filter((skill) =>
      this.containsSkill(lowercaseText, skill)
    );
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

  private hasEnoughJobContent(vacancyFacts: VacancyFacts, visibleText: string) {
    const lowercaseText = visibleText.toLowerCase();
    const jobSignalCount = JOB_CONTENT_SIGNALS.filter((signal) =>
      lowercaseText.includes(signal)
    ).length;
    const hasRoleTitle =
      vacancyFacts.jobTitle !== "Target Role" &&
      !/\b(sign in|log in|login)\b/i.test(vacancyFacts.jobTitle);
    const hasRequirements =
      vacancyFacts.requiredSkills.length > 0 ||
      vacancyFacts.desiredQualifications.length > 0 ||
      vacancyFacts.yearsOfExperience !== undefined;
    const hasResponsibilities = vacancyFacts.keyResponsibilities.length > 0;

    return hasRoleTitle && jobSignalCount >= 3 && (hasRequirements || hasResponsibilities);
  }

  private containsSkill(lowercaseText: string, skill: string) {
    const escapedSkill = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    if (/^[a-z0-9]+$/i.test(skill)) {
      return new RegExp(`(^|[^a-z0-9])${escapedSkill}([^a-z0-9]|$)`, "i").test(
        lowercaseText
      );
    }

    return lowercaseText.includes(skill.toLowerCase());
  }
}
