import { NextRequest, NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/app-error";
import { requireAuthenticatedSession } from "@/lib/session";
import { AuditLogRepository } from "@/lib/repositories/audit-log.repository";
import { CvRepository } from "@/lib/repositories/cv.repository";
import { CvParserService } from "@/lib/services/cv-parser.service";
import { CvUploadValidatorService } from "@/lib/services/cv-upload-validator.service";

export const runtime = "nodejs";

const auditLogRepository = new AuditLogRepository();
const cvRepository = new CvRepository();
const cvParserService = new CvParserService();
const cvUploadValidatorService = new CvUploadValidatorService();

export async function GET(request: NextRequest) {
  try {
    const authSession = await requireAuthenticatedSession(request);
    const metadata = await cvRepository.getActiveMetadata(
      authSession.user.userId
    );
    return NextResponse.json({ cv: metadata });
  } catch (error) {
    if (!(error instanceof AppError && error.statusCode === 401)) {
      await auditLogRepository.appendAuditEvent("unknown", "processing-error", {
        operation: "cv-metadata",
        error: error instanceof Error ? error.message : "unknown"
      });
    }
    const errorResponse = toErrorResponse(error);
    return NextResponse.json(errorResponse.body, {
      status: errorResponse.statusCode
    });
  }
}

export async function POST(request: NextRequest) {
  try {
    const authSession = await requireAuthenticatedSession(request);
    const formData = await request.formData();
    const cvFile = formData.get("cv");

    if (!(cvFile instanceof File)) {
      throw new AppError(
        "cv-file-required",
        "Please choose a PDF or DOCX CV file before uploading.",
        400
      );
    }

    cvUploadValidatorService.validateCvUpload(
      cvFile.name,
      cvFile.type,
      cvFile.size
    );

    const fileBuffer = Buffer.from(await cvFile.arrayBuffer());
    const parsedText = await cvParserService.parseCvDocument(
      fileBuffer,
      cvFile.name,
      cvFile.type
    );
    const metadata = await cvRepository.saveCv(authSession.user.userId, {
      filename: cvFile.name,
      contentType: cvFile.type,
      fileSizeBytes: cvFile.size,
      fileBuffer,
      parsedText
    });

    await auditLogRepository.appendAuditEvent(authSession.user.userId, "cv-uploaded", {
      cvId: metadata.cvId,
      filename: metadata.filename,
      fileSizeBytes: metadata.fileSizeBytes
    });

    return NextResponse.json({ cv: metadata });
  } catch (error) {
    if (!(error instanceof AppError && error.statusCode === 401)) {
      await auditLogRepository.appendAuditEvent("unknown", "processing-error", {
        operation: "cv-upload",
        error: error instanceof Error ? error.message : "unknown"
      });
    }
    const errorResponse = toErrorResponse(error);
    return NextResponse.json(errorResponse.body, {
      status: errorResponse.statusCode
    });
  }
}
