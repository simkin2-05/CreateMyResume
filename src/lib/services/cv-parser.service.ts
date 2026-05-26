import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";
import { AppError } from "@/lib/app-error";

export class CvParserService {
  async parseCvDocument(
    fileBuffer: Buffer,
    filename: string,
    contentType: string
  ) {
    try {
      const parsedText = contentType === "application/pdf"
        ? await this.parsePdf(fileBuffer)
        : await this.parseDocx(fileBuffer);

      const normalizedText = parsedText
        .replace(/\r/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();

      if (normalizedText.length < 50) {
        throw new Error("Parsed CV text is too short.");
      }

      return normalizedText;
    } catch (error) {
      throw new AppError(
        "cv-unreadable",
        "We were unable to read your CV file. Please check the file is not corrupted and try again.",
        422,
        {
          filename,
          contentType,
          parserError: error instanceof Error ? error.message : "unknown"
        }
      );
    }
  }

  private async parsePdf(fileBuffer: Buffer) {
    const pdfParser = new PDFParse({ data: fileBuffer });

    try {
      const result = await pdfParser.getText();
      return result.text;
    } finally {
      await pdfParser.destroy();
    }
  }

  private async parseDocx(fileBuffer: Buffer) {
    const result = await mammoth.extractRawText({ buffer: fileBuffer });
    return result.value;
  }
}
