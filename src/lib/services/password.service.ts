import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);
const KEY_LENGTH = 64;

export class PasswordService {
  async hashPassword(password: string) {
    const passwordSalt = randomBytes(16).toString("base64url");
    const derivedKey = (await scrypt(password, passwordSalt, KEY_LENGTH)) as Buffer;

    return {
      passwordHash: derivedKey.toString("base64url"),
      passwordSalt
    };
  }

  async verifyPassword(
    password: string,
    passwordHash: string,
    passwordSalt: string
  ) {
    const actualHash = (await scrypt(password, passwordSalt, KEY_LENGTH)) as Buffer;
    const expectedHash = Buffer.from(passwordHash, "base64url");

    return (
      actualHash.length === expectedHash.length &&
      timingSafeEqual(actualHash, expectedHash)
    );
  }
}
