import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { Database } from "./schema";
import { seedDatabase } from "./seed";
import { BRAND_NAME } from "./brand";
import { syncAllCampaignVideos } from "./distribution";

const directory = join(process.cwd(), "data", "celebrity");
const filename = process.env.NODE_ENV === "production" ? "app.sqlite" : "preview.sqlite";
let connection: DatabaseSync | undefined;
const revisions = new WeakMap<Database, number>();

// 로컬 단일 서비스용 저장소. 도메인 객체와 기존 액션의 동기식 경계를 유지한다.
export function store(): DatabaseSync {
  if (connection) return connection;
  mkdirSync(directory, { recursive: true });
  const { DatabaseSync } = process.getBuiltinModule("node:sqlite");
  const sql = new DatabaseSync(join(directory, filename));
  try {
    sql.exec(`
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS app_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        revision INTEGER NOT NULL DEFAULT 0,
        payload TEXT NOT NULL CHECK (json_valid(payload))
      );
      CREATE TABLE IF NOT EXISTS local_keys (name TEXT PRIMARY KEY, value TEXT NOT NULL);
    `);
    if (!sql.prepare("SELECT id FROM app_state WHERE id = 1").get()) {
      const initial = seedDatabase();
      syncAllCampaignVideos(initial);
      sql.prepare("INSERT OR IGNORE INTO app_state(id, payload) VALUES (1, ?)").run(JSON.stringify(initial));
    }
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
  const row = store().prepare("SELECT revision, payload FROM app_state WHERE id = 1").get();
  if (typeof row?.payload !== "string") throw new Error(`${BRAND_NAME} DB를 읽을 수 없습니다.`);
  const db = JSON.parse(row.payload) as Database;
  revisions.set(db, Number(row.revision));
  return db;
}

// 여러 요청이 동시에 수정하면 오래된 스냅샷으로 덮어쓰지 않는다.
export function saveDb(db: Database): void {
  const version = revisions.get(db);
  if (version === undefined) throw new Error("DB 버전을 확인할 수 없습니다.");
  syncAllCampaignVideos(db);
  const result = store().prepare(
    "UPDATE app_state SET payload = ?, revision = revision + 1 WHERE id = 1 AND revision = ?"
  ).run(JSON.stringify(db), version);
  if (!result.changes) throw new Error("변경된 데이터가 있습니다. 새로고침 후 다시 시도해 주세요.");
  revisions.set(db, version + 1);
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
    throw error;
  }
}
