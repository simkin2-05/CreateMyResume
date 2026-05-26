import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AppError, toErrorResponse } from "@/lib/app-error";
import { attachSessionCookie, getOrCreateUserSession } from "@/lib/session";
import { AuditLogRepository } from "@/lib/repositories/audit-log.repository";
import { CvRepository } from "@/lib/repositories/cv.repository";
import { JobResultRepository } from "@/lib/repositories/job-result.repository";
import { AiDetectionGuardService } from "@/lib/services/ai-detection-guard.service";
import { CvTailoringService } from "@/lib/services/cv-tailoring.service";
import { JobMatchAnalyserService } from "@/lib/services/job-match-analyser.service";
import { PdfGenerationService } from "@/lib/services/pdf-generation.service";
import { VacancyScrapeService } from "@/lib/services/vacancy-scrape.service";

export const runtime = "nodejs";

const jobMatchRequestSchema = z.object({
  jobVacancyUrl: z.string().min(1)
});

const auditLogRepository = new AuditLogRepository();
const cvRepository = new CvRepository();
const jobResultRepository = new JobResultRepository();
const aiDetectionGuardService = new AiDetectionGuardService();
const cvTailoringService = new CvTailoringService();
const jobMatchAnalyserService = new JobMatchAnalyserService();
const pdfGenerationService = new PdfGenerationService();
const vacancyScrapeService = new VacancyScrapeService();

export async function POST(request: NextRequest) {
  const session = getOrCreateUserSession(request);

  try {
    const requestBody = jobMatchRequestSchema.parse(await request.json());
    const activeCv = await cvRepository.getActiveCv(session.userId);

    if (!activeCv) {
      throw new AppError(
        "cv-required-before-job-match",
        "Please upload your CV before starting a job match.",
        409
      );
    }

    await auditLogRepository.appendAuditEvent(
      session.userId,
      "job-match-requested",
      {
        cvId: activeCv.metadata.cvId,
        jobVacancyUrl: requestBody.jobVacancyUrl
      }
    );

    const vacancyFacts = await vacancyScrapeService.extractVacancyFacts(
      requestBody.jobVacancyUrl
    );
    const matchScoreReport = jobMatchAnalyserService.calculateMatchScore(
      activeCv.parsedText,
      vacancyFacts
    );

    if (!matchScoreReport.isMatch) {
      await auditLogRepository.appendAuditEvent(
        session.userId,
        "job-match-completed",
        {
          cvId: activeCv.metadata.cvId,
          scorePercentage: matchScoreReport.scorePercentage,
          thresholdPercentage: matchScoreReport.thresholdPercentage,
          result: "mismatch"
        }
      );

      return attachSessionCookie(
        NextResponse.json({
          status: "mismatch",
          vacancyFacts,
          matchScoreReport
        }),
        session
      );
    }

    const tailoredCvDraft = cvTailoringService.tailorCvText(
      activeCv.parsedText,
      vacancyFacts,
      matchScoreReport
    );
    const guardedCv = aiDetectionGuardService.validateHumanTone(tailoredCvDraft);
    const pdfBuffer = await pdfGenerationService.renderTailoredCvPdf(
      guardedCv.tailoredCvText
    );
    const tailoredCvResult = await jobResultRepository.saveTailoredCv(
      session.userId,
      {
        vacancyFacts,
        matchScoreReport,
        tailoredCvText: guardedCv.tailoredCvText,
        aiDetectionScorePercentage: guardedCv.aiDetectionScorePercentage,
        pdfBuffer
      }
    );

    await auditLogRepository.appendAuditEvent(
      session.userId,
      "tailored-cv-generated",
      {
        documentId: tailoredCvResult.documentId,
        scorePercentage: matchScoreReport.scorePercentage,
        aiDetectionScorePercentage: tailoredCvResult.aiDetectionScorePercentage
      }
    );

    return attachSessionCookie(
      NextResponse.json({
        status: "success",
        vacancyFacts,
        matchScoreReport,
        tailoredCvResult
      }),
      session
    );
  } catch (error) {
    const mappedError =
      error instanceof z.ZodError
        ? new AppError(
            "invalid-job-match-request",
            "Please enter a valid job vacancy URL before submitting.",
            400
          )
        : error;

    await auditLogRepository.appendAuditEvent(
      session.userId,
      "processing-error",
      {
        operation: "job-match",
        error:
          mappedError instanceof Error ? mappedError.message : "unknown error"
      }
    );

    const errorResponse = toErrorResponse(mappedError);
    return attachSessionCookie(
      NextResponse.json(errorResponse.body, { status: errorResponse.statusCode }),
      session
    );
  }
}
