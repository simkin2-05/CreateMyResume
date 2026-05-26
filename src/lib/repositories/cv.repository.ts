import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { encryptBuffer, encryptText, decryptText } from "@/lib/infrastructure/encryption";
import { getUserStoragePath } from "@/lib/infrastructure/storage-paths";
import type { ActiveCv, CvMetadata, StoredCvRecord } from "@/lib/types/cv";

type CvIndex = {
  records: StoredCvRecord[];
};

type SaveCvInput = {
  filename: string;
  contentType: string;
  fileSizeBytes: number;
  fileBuffer: Buffer;
  parsedText: string;
};

export class CvRepository {
  async saveCv(userId: string, input: SaveCvInput): Promise<CvMetadata> {
    const userDirectory = getUserStoragePath(userId);
    await mkdir(userDirectory, { recursive: true });

    const cvId = randomUUID();
    const uploadedAt = new Date().toISOString();
    const existingIndex = await this.readIndex(userId);
    const archivedRecords = existingIndex.records.map((record) =>
      record.active
        ? {
            ...record,
            active: false,
            archivedAt: uploadedAt
          }
        : record
    );
    const encryptedBlobPath = path.join("cvs", `${cvId}.file.enc`);
    const encryptedTextPath = path.join("cvs", `${cvId}.text.enc`);
    const record: StoredCvRecord = {
      cvId,
      filename: input.filename,
      contentType: input.contentType,
      fileSizeBytes: input.fileSizeBytes,
      uploadedAt,
      active: true,
      encryptedBlobPath,
      encryptedTextPath
    };

    await mkdir(getUserStoragePath(userId, "cvs"), { recursive: true });
    await writeFile(
      getUserStoragePath(userId, encryptedBlobPath),
      encryptBuffer(input.fileBuffer)
    );
    await writeFile(
      getUserStoragePath(userId, encryptedTextPath),
      encryptText(input.parsedText)
    );
    await this.writeIndex(userId, {
      records: [...archivedRecords, record]
    });

    return this.toMetadata(record);
  }

  async getActiveMetadata(userId: string): Promise<CvMetadata | null> {
    const record = await this.getActiveRecord(userId);
    return record ? this.toMetadata(record) : null;
  }

  async getActiveCv(userId: string): Promise<ActiveCv | null> {
    const record = await this.getActiveRecord(userId);

    if (!record) {
      return null;
    }

    const encryptedText = await readFile(
      getUserStoragePath(userId, record.encryptedTextPath)
    );

    return {
      metadata: this.toMetadata(record),
      parsedText: decryptText(encryptedText)
    };
  }

  private async getActiveRecord(userId: string) {
    const index = await this.readIndex(userId);
    return index.records.find((record) => record.active) ?? null;
  }

  private async readIndex(userId: string): Promise<CvIndex> {
    try {
      const indexFile = await readFile(
        getUserStoragePath(userId, "cv-index.json"),
        "utf8"
      );
      return JSON.parse(indexFile) as CvIndex;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return { records: [] };
      }

      throw error;
    }
  }

  private async writeIndex(userId: string, index: CvIndex) {
    await writeFile(
      getUserStoragePath(userId, "cv-index.json"),
      JSON.stringify(index, null, 2),
      "utf8"
    );
  }

  private toMetadata(record: StoredCvRecord): CvMetadata {
    return {
      cvId: record.cvId,
      filename: record.filename,
      contentType: record.contentType,
      fileSizeBytes: record.fileSizeBytes,
      uploadedAt: record.uploadedAt
    };
  }
}
