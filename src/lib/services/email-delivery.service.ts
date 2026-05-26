import { mkdir, appendFile } from "node:fs/promises";
import path from "node:path";
import { getRuntimeDataPath } from "@/lib/infrastructure/storage-paths";

type SendVerificationEmailInput = {
  email: string;
  verificationUrl: string;
};

export class EmailDeliveryService {
  async sendVerificationEmail(input: SendVerificationEmailInput) {
    const apiKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.AUTH_EMAIL_FROM ?? "noreply@createmyresume.local";

    if (apiKey) {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          authorization: `Bearer ${apiKey}`,
          "content-type": "application/json"
        },
        body: JSON.stringify({
          from: fromEmail,
          to: input.email,
          subject: "Verify your CreateMyResume account",
          html: this.buildEmailHtml(input.verificationUrl)
        })
      });

      if (response.ok) {
        return;
      }
    }

    await this.writeDevelopmentOutbox(input);
  }

  private buildEmailHtml(verificationUrl: string) {
    return `
      <p>Welcome to CreateMyResume.</p>
      <p>Please verify your email address to activate your account.</p>
      <p><a href="${verificationUrl}">Verify my account</a></p>
      <p>If you did not create this account, you can ignore this email.</p>
    `;
  }

  private async writeDevelopmentOutbox(input: SendVerificationEmailInput) {
    const outboxPath = getRuntimeDataPath("auth", "email-outbox.jsonl");
    await mkdir(path.dirname(outboxPath), { recursive: true });
    await appendFile(
      outboxPath,
      `${JSON.stringify({
        to: input.email,
        subject: "Verify your CreateMyResume account",
        verificationUrl: input.verificationUrl,
        writtenAt: new Date().toISOString()
      })}\n`,
      "utf8"
    );
  }
}
