export const MAX_CV_UPLOAD_BYTES = 10 * 1024 * 1024;

export const SUPPORTED_CV_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
] as const;

export const SUPPORTED_CV_EXTENSIONS = [".pdf", ".docx"] as const;

export const MIN_MATCH_SCORE_THRESHOLD = Number.parseInt(
  process.env.MIN_MATCH_SCORE_THRESHOLD ?? "60",
  10
);

export const MAX_AI_RETRY_ATTEMPTS = 3;

export const USER_SESSION_COOKIE = "create_my_resume_user_id";

export const RUNTIME_DATA_DIRECTORY =
  process.env.CV_DATA_DIRECTORY ?? ".data";
