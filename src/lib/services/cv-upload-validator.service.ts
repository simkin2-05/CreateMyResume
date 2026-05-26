import {
  MAX_CV_UPLOAD_BYTES,
  SUPPORTED_CV_EXTENSIONS,
  SUPPORTED_CV_TYPES
} from "@/lib/constants";
import { AppError } from "@/lib/app-error";

export class CvUploadValidatorService {
  validateCvUpload(filename: string, contentType: string, fileSizeBytes: number) {
    const lowercaseFilename = filename.toLowerCase();
    const hasSupportedExtension = SUPPORTED_CV_EXTENSIONS.some((extension) =>
      lowercaseFilename.endsWith(extension)
    );
    const hasSupportedContentType = SUPPORTED_CV_TYPES.includes(
      contentType as (typeof SUPPORTED_CV_TYPES)[number]
    );

    if (!hasSupportedExtension || !hasSupportedContentType) {
      throw new AppError(
        "unsupported-cv-file-type",
        "We only accept CV files in PDF or DOCX format. Please upload a supported file.",
        400,
        { filename, contentType }
      );
    }

    if (fileSizeBytes > MAX_CV_UPLOAD_BYTES) {
      throw new AppError(
        "cv-file-too-large",
        "Your CV file is larger than 10 MB. Please upload a smaller PDF or DOCX file.",
        400,
        { filename, fileSizeBytes }
      );
    }
  }
}
