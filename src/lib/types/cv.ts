export type CvMetadata = {
  cvId: string;
  filename: string;
  contentType: string;
  fileSizeBytes: number;
  uploadedAt: string;
};

export type StoredCvRecord = CvMetadata & {
  active: boolean;
  archivedAt?: string;
  encryptedBlobPath: string;
  encryptedTextPath: string;
};

export type ActiveCv = {
  metadata: CvMetadata;
  parsedText: string;
};
