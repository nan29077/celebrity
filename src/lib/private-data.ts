import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";
import { localSecret } from "./db";

// 주민등록번호처럼 그대로 저장하면 안 되는 값을 암호화한다 (AES-256-GCM).

const PREFIX = "enc:";
const key = () => createHash("sha256").update(process.env.CELEBRITY_DATA_KEY?.trim() || localSecret("personal")).digest();

export function sealPrivate(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

/** 암호화 이전에 저장된 값은 그대로 돌려준다. */
export function openPrivate(stored: string): string {
  if (!stored.startsWith(PREFIX)) return stored;
  const raw = Buffer.from(stored.slice(PREFIX.length), "base64");
  const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
}
