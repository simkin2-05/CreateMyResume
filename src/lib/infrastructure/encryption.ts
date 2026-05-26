import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const INITIALIZATION_VECTOR_LENGTH = 12;
const AUTHENTICATION_TAG_LENGTH = 16;

function getEncryptionKey() {
  const configuredKey = process.env.CV_ENCRYPTION_KEY;
  const keyMaterial =
    configuredKey ??
    "development-only-create-my-resume-encryption-key-change-before-production";

  return createHash("sha256").update(keyMaterial).digest();
}

export function encryptBuffer(plainBuffer: Buffer) {
  const initializationVector = randomBytes(INITIALIZATION_VECTOR_LENGTH);
  const cipher = createCipheriv(
    ALGORITHM,
    getEncryptionKey(),
    initializationVector
  );
  const encryptedContent = Buffer.concat([
    cipher.update(plainBuffer),
    cipher.final()
  ]);
  const authenticationTag = cipher.getAuthTag();

  return Buffer.concat([
    initializationVector,
    authenticationTag,
    encryptedContent
  ]);
}

export function decryptBuffer(encryptedBuffer: Buffer) {
  const initializationVector = encryptedBuffer.subarray(
    0,
    INITIALIZATION_VECTOR_LENGTH
  );
  const authenticationTag = encryptedBuffer.subarray(
    INITIALIZATION_VECTOR_LENGTH,
    INITIALIZATION_VECTOR_LENGTH + AUTHENTICATION_TAG_LENGTH
  );
  const encryptedContent = encryptedBuffer.subarray(
    INITIALIZATION_VECTOR_LENGTH + AUTHENTICATION_TAG_LENGTH
  );
  const decipher = createDecipheriv(
    ALGORITHM,
    getEncryptionKey(),
    initializationVector
  );

  decipher.setAuthTag(authenticationTag);

  return Buffer.concat([
    decipher.update(encryptedContent),
    decipher.final()
  ]);
}

export function encryptText(plainText: string) {
  return encryptBuffer(Buffer.from(plainText, "utf8"));
}

export function decryptText(encryptedBuffer: Buffer) {
  return decryptBuffer(encryptedBuffer).toString("utf8");
}
