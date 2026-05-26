import { mkdir, appendFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { getRuntimeDataPath } from "@/lib/infrastructure/storage-paths";

export type AuditEventType =
  | "account-registered"
  | "account-verified"
  | "user-signed-in"
  | "user-signed-out"
  | "cv-uploaded"
  | "job-match-requested"
  | "job-match-completed"
  | "tailored-cv-generated"
  | "processing-error";

export class AuditLogRepository {
  async appendAuditEvent(
    userId: string,
    eventType: AuditEventType,
    details: Record<string, unknown> = {}
  ) {
    const auditLogPath = getRuntimeDataPath("audit-log.jsonl");
    await mkdir(path.dirname(auditLogPath), { recursive: true });

    await appendFile(
      auditLogPath,
      `${JSON.stringify({
        eventId: randomUUID(),
        userId,
        eventType,
        occurredAt: new Date().toISOString(),
        details
      })}\n`,
      "utf8"
    );
  }
}
