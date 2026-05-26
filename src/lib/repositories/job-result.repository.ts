import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { encryptBuffer, encryptText, decryptBuffer, decryptText } from "@/lib/infrastructure/encryption";
import { getUserStoragePath } from "@/lib/infrastructure/storage-paths";
import type {
  MatchScoreReport,
  TailoredCvResult,
  VacancyFacts
} from "@/lib/types/job-match";

type StoredJobResult = {
  documentId: string;
  jobTitle: string;
  createdAt: string;
  encryptedPdfPath: string;
  encryptedResultPath: string;
};

type JobResultIndex = {
  records: StoredJobResult[];
};

type SaveTailoredCvInput = {
  vacancyFacts: VacancyFacts;
  matchScoreReport: MatchScoreReport;
  tailoredCvText: string;
  aiDetectionScorePercentage: number;
  pdfBuffer: Buffer;
};

export class JobResultRepository {
  async saveTailoredCv(
    userId: string,
    input: SaveTailoredCvInput
  ): Promise<TailoredCvResult> {
    const documentId = randomUUID();
    const userResultsDirectory = getUserStoragePath(userId, "job-results");
    await mkdir(userResultsDirectory, { recursive: true });

    const encryptedPdfPath = path.join("job-results", `${documentId}.pdf.enc`);
    const encryptedResultPath = path.join(
      "job-results",
      `${documentId}.json.enc`
    );
    const generatedAt = new Date().toISOString();
    const result: TailoredCvResult = {
      documentId,
      jobTitle: input.vacancyFacts.jobTitle,
      tailoredCvText: input.tailoredCvText,
      generatedAt,
      aiDetectionScorePercentage: input.aiDetectionScorePercentage,
      downloadUrl: `/api/pdf-download/${documentId}`
    };
    const existingIndex = await this.readIndex(userId);

    await writeFile(
      getUserStoragePath(userId, encryptedPdfPath),
      encryptBuffer(input.pdfBuffer)
    );
    await writeFile(
      getUserStoragePath(userId, encryptedResultPath),
      encryptText(
        JSON.stringify(
          {
            result,
            vacancyFacts: input.vacancyFacts,
            matchScoreReport: input.matchScoreReport
          },
          null,
          2
        )
      )
    );
    await this.writeIndex(userId, {
      records: [
        ...existingIndex.records,
        {
          documentId,
          jobTitle: input.vacancyFacts.jobTitle,
          createdAt: generatedAt,
          encryptedPdfPath,
          encryptedResultPath
        }
      ]
    });

    return result;
  }

  async getPdf(userId: string, documentId: string) {
    const index = await this.readIndex(userId);
    const record = index.records.find(
      (storedRecord) => storedRecord.documentId === documentId
    );

    if (!record) {
      return null;
    }

    const encryptedPdf = await readFile(
      getUserStoragePath(userId, record.encryptedPdfPath)
    );

    return {
      filename: `${record.jobTitle.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-tailored-cv.pdf`,
      pdfBuffer: decryptBuffer(encryptedPdf)
    };
  }

  async getResultText(userId: string, documentId: string) {
    const index = await this.readIndex(userId);
    const record = index.records.find(
      (storedRecord) => storedRecord.documentId === documentId
    );

    if (!record) {
      return null;
    }

    const encryptedResult = await readFile(
      getUserStoragePath(userId, record.encryptedResultPath)
    );

    return decryptText(encryptedResult);
  }

  private async readIndex(userId: string): Promise<JobResultIndex> {
    try {
      const indexFile = await readFile(
        getUserStoragePath(userId, "job-result-index.json"),
        "utf8"
      );
      return JSON.parse(indexFile) as JobResultIndex;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return { records: [] };
      }

      throw error;
    }
  }

  private async writeIndex(userId: string, index: JobResultIndex) {
    await writeFile(
      getUserStoragePath(userId, "job-result-index.json"),
      JSON.stringify(index, null, 2),
      "utf8"
    );
  }
}
