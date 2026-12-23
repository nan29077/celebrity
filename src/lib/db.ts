import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { Database } from "./schema";
import { seedDatabase, starterDatabase } from "./seed";
import { forgetState, prepareState, readState, writeState } from "./state-store";
import { syncAllCampaignVideos } from "./distribution";
import { expireParticipations } from "./participation";

const directory = join(process.cwd(), "data", "celebrity");
const filename = process.env.NODE_ENV === "production" ? "app.sqlite" : "preview.sqlite";
let connection: DatabaseSync | undefined;

// 로컬 단일 서비스용 저장소. 도메인 객체와 기존 액션의 동기식 경계를 유지한다.
export function store(): DatabaseSync {
  if (connection) return connection;
  mkdirSync(directory, { recursive: true });
  const { DatabaseSync } = process.getBuiltinModule("node:sqlite");
  const sql = new DatabaseSync(join(directory, filename));
  try {
    sql.exec(`
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS local_keys (name TEXT PRIMARY KEY, value TEXT NOT NULL);
    `);
    prepareState(sql, () => {
      // 운영 앱은 샘플 회원과 거래 없이 최고관리자와 기본 설정으로 시작한다.
      const initial = process.env.NODE_ENV === "production" ? starterDatabase() : seedDatabase();
      syncAllCampaignVideos(initial);
      return initial;
    });
    for (const key of ["session", "pin", "personal"]) {
      sql.prepare("INSERT OR IGNORE INTO local_keys(name, value) VALUES (?, ?)").run(key, randomBytes(32).toString("hex"));
    }
    connection = sql;
    return sql;
  } catch (error) {
    sql.close();
    throw error;
  }
}

export function localSecret(name: "session" | "pin" | "personal"): string {
  const row = store().prepare("SELECT value FROM local_keys WHERE name = ?").get(name);
  if (typeof row?.value !== "string") throw new Error("로컬 키를 읽을 수 없습니다.");
  return row.value;
}

export function getDb(): Database {
  return readState(store());
}

// 여러 요청이 동시에 수정하면 오래된 스냅샷으로 덮어쓰지 않는다.
export function saveDb(db: Database): void {
  expireParticipations(db);
  syncAllCampaignVideos(db);
  if (!writeState(store(), db)) throw new Error("변경된 데이터가 있습니다. 새로고침 후 다시 시도해 주세요.");
}

export function tx<T>(mutator: (db: Database) => T): T {
  const sql = store();
  sql.exec("BEGIN IMMEDIATE");
  try {
    const db = getDb();
    const result = mutator(db);
    saveDb(db);
    sql.exec("COMMIT");
    return result;
  } catch (error) {
    sql.exec("ROLLBACK");
    forgetState(sql);
    throw error;
  }
}
