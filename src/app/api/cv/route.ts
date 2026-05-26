import { NextRequest, NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/app-error";
import { attachSessionCookie, getOrCreateUserSession } from "@/lib/session";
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
  const session = getOrCreateUserSession(request);

  try {
    const metadata = await cvRepository.getActiveMetadata(session.userId);
    const response = NextResponse.json({ cv: metadata });
    return attachSessionCookie(response, session);
  } catch (error) {
    await auditLogRepository.appendAuditEvent(
      session.userId,
      "processing-error",
      {
        operation: "cv-metadata",
        error: error instanceof Error ? error.message : "unknown"
      }
    );
    const errorResponse = toErrorResponse(error);
    return attachSessionCookie(
      NextResponse.json(errorResponse.body, { status: errorResponse.statusCode }),
      session
    );
  }
}

export async function POST(request: NextRequest) {
  const session = getOrCreateUserSession(request);

  try {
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
    const metadata = await cvRepository.saveCv(session.userId, {
      filename: cvFile.name,
      contentType: cvFile.type,
      fileSizeBytes: cvFile.size,
      fileBuffer,
      parsedText
    });

    await auditLogRepository.appendAuditEvent(session.userId, "cv-uploaded", {
      cvId: metadata.cvId,
      filename: metadata.filename,
      fileSizeBytes: metadata.fileSizeBytes
    });

    return attachSessionCookie(NextResponse.json({ cv: metadata }), session);
  } catch (error) {
    await auditLogRepository.appendAuditEvent(
      session.userId,
      "processing-error",
      {
        operation: "cv-upload",
        error: error instanceof Error ? error.message : "unknown"
      }
    );
    const errorResponse = toErrorResponse(error);
    return attachSessionCookie(
      NextResponse.json(errorResponse.body, { status: errorResponse.statusCode }),
      session
    );
  }
}
