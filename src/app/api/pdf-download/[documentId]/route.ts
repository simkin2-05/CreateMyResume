import { NextRequest, NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/app-error";
import { attachSessionCookie, getOrCreateUserSession } from "@/lib/session";
import { AuditLogRepository } from "@/lib/repositories/audit-log.repository";
import { JobResultRepository } from "@/lib/repositories/job-result.repository";

export const runtime = "nodejs";

const auditLogRepository = new AuditLogRepository();
const jobResultRepository = new JobResultRepository();

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ documentId: string }> }
) {
  const session = getOrCreateUserSession(request);

  try {
    const { documentId } = await context.params;

    if (!/^[a-f0-9-]{36}$/i.test(documentId)) {
      throw new AppError(
        "invalid-document-id",
        "We could not find that tailored CV PDF. Please generate it again.",
        404
      );
    }

    const storedPdf = await jobResultRepository.getPdf(
      session.userId,
      documentId
    );

    if (!storedPdf) {
      throw new AppError(
        "pdf-not-found",
        "We could not find that tailored CV PDF. Please generate it again.",
        404
      );
    }

    return attachSessionCookie(
      new NextResponse(storedPdf.pdfBuffer, {
        headers: {
          "content-type": "application/pdf",
          "content-disposition": `attachment; filename="${storedPdf.filename}"`
        }
      }),
      session
    );
  } catch (error) {
    await auditLogRepository.appendAuditEvent(
      session.userId,
      "processing-error",
      {
        operation: "pdf-download",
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
