import PDFDocument from "pdfkit";
import { AppError } from "@/lib/app-error";

export class PdfGenerationService {
  async renderTailoredCvPdf(tailoredCvText: string) {
    try {
      return await new Promise<Buffer>((resolve, reject) => {
        const document = new PDFDocument({
          margin: 56,
          size: "A4",
          info: {
            Title: "Tailored CV",
            Author: "CreateMyResume"
          }
        });
        const chunks: Buffer[] = [];

        document.on("data", (chunk: Buffer) => chunks.push(chunk));
        document.on("end", () => resolve(Buffer.concat(chunks)));
        document.on("error", reject);

        this.writeDocumentContent(document, tailoredCvText);
        document.end();
      });
    } catch {
      throw new AppError(
        "pdf-generation-failed",
        "We were unable to create your PDF at this time. Your tailored CV content is preserved. Please try downloading again.",
        500
      );
    }
  }

  private writeDocumentContent(document: PDFKit.PDFDocument, tailoredCvText: string) {
    const lines = tailoredCvText.split("\n");

    lines.forEach((line, index) => {
      if (index === 0) {
        document.font("Helvetica-Bold").fontSize(20).text(line, {
          align: "left"
        });
        document.moveDown(0.8);
        return;
      }

      if (!line.trim()) {
        document.moveDown(0.4);
        return;
      }

      if (!line.startsWith("-") && line.length < 45) {
        document.font("Helvetica-Bold").fontSize(13).text(line);
        document.moveDown(0.2);
        return;
      }

      document.font("Helvetica").fontSize(10.5).text(line, {
        lineGap: 3,
        paragraphGap: 2
      });
    });
  }
}
