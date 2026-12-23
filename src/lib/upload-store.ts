import { mkdir, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { nanoid } from "nanoid";
import { getDb, tx } from "./db";
import type { Database, Profile } from "./schema";

// 회원이 올린 파일의 저장, 총용량 제한, 쓰지 않는 파일 정리를 한곳에서 처리한다.

const directory = () => join(process.cwd(), "data", "celebrity", "uploads");
const MB = 1024 * 1024;
const KEEP_UNUSED_MS = 24 * 3600_000;

/** 회원별 총용량 */
export const uploadQuota = (user: Profile) => (user.role === "buyer" ? 200 : 3000) * MB;

export function uploadUsage(db: Database, userId: string): number {
  return (db.uploads ?? []).filter((u) => u.user_id === userId).reduce((sum, u) => sum + u.size, 0);
}

/** 등록을 마치지 않고 남은 파일. 하루가 지나면 지운다. */
export function unusedUploads(db: Database, userId: string, time = Date.now()): string[] {
  const old = (db.uploads ?? []).filter((u) => u.user_id === userId && time - Date.parse(u.created_at) > KEEP_UNUSED_MS);
  if (!old.length) return [];
  const used = JSON.stringify({ ...db, uploads: [], audit_logs: [] });
  return old.filter((u) => !used.includes(u.url)).map((u) => u.url);
}

export async function storeUpload(user: Profile, file: File): Promise<{ url: string } | { error: string }> {
  const unused = unusedUploads(getDb(), user.id);
  if (unused.length) {
    const removed = tx((db) => {
      // 확인하는 사이에 쓰이기 시작한 파일은 남긴다.
      const still = unusedUploads(db, user.id);
      db.uploads = (db.uploads ?? []).filter((u) => !still.includes(u.url));
      return still;
    });
    await Promise.all(removed.map((url) => unlink(join(directory(), url.split("/").pop()!)).catch(() => undefined)));
  }

  const url = `/uploads/${nanoid()}.${file.name.split(".").pop()!.toLowerCase()}`;
  const reserved = tx((db) => {
    if (uploadUsage(db, user.id) + file.size > uploadQuota(user)) return false;
    (db.uploads ??= []).push({ url, user_id: user.id, size: file.size, name: file.name.slice(0, 200), created_at: new Date().toISOString() });
    return true;
  });
  if (!reserved) return { error: `회원별 저장 공간 ${uploadQuota(user) / MB}MB를 모두 사용했습니다. 운영팀에 문의해 주세요.` };
  try {
    await mkdir(directory(), { recursive: true });
    await writeFile(join(directory(), url.split("/").pop()!), Buffer.from(await file.arrayBuffer()));
  } catch (error) {
    tx((db) => { db.uploads = (db.uploads ?? []).filter((u) => u.url !== url); });
    throw error;
  }
  return { url };
}
