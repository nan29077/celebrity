import type { DatabaseSync } from "node:sqlite";
import type { Database } from "./schema";

// ===========================================================================
// 목록(회원, 주문, 캠페인 등)마다 한 행으로 나눠 저장한다. 앱과 scripts가 함께 쓴다.
// 읽을 때는 화면이 실제로 쓰는 목록만 해석하고, 저장할 때는 달라진 목록만 다시 쓴다.
// app_state에는 전체 버전 번호만 남긴다. 버전이 다르면 저장을 막아 덮어쓰기를 방지한다.
// ===========================================================================

type Row = { revision: number; payload: string };
type Cache = { revision: number; rows: Map<string, Row> };
type Snapshot = { revision: number; texts: Map<string, string> };

const caches = new WeakMap<DatabaseSync, Cache>();
const snapshots = new WeakMap<object, Snapshot>();

function transaction<T>(sql: DatabaseSync, begin: "BEGIN" | "BEGIN IMMEDIATE", work: () => T): T {
  if (sql.isTransaction) return work();
  sql.exec(begin);
  try {
    const result = work();
    sql.exec("COMMIT");
    return result;
  } catch (error) {
    if (sql.isTransaction) sql.exec("ROLLBACK");
    throw error;
  }
}

const createTables = `
  CREATE TABLE IF NOT EXISTS app_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    revision INTEGER NOT NULL DEFAULT 0,
    payload TEXT NOT NULL CHECK (json_valid(payload))
  );
  CREATE TABLE IF NOT EXISTS app_data (
    name TEXT PRIMARY KEY,
    revision INTEGER NOT NULL,
    payload TEXT NOT NULL CHECK (json_valid(payload))
  );
`;

/** 표를 준비한다. 한 행에 모두 담던 이전 파일은 옆에 백업한 뒤 목록별로 옮긴다. */
export function prepareState(sql: DatabaseSync, seed?: () => Database): void {
  sql.exec(createTables);
  const read = () => sql.prepare("SELECT revision, payload FROM app_state WHERE id = 1").get() as Row | undefined;
  const legacy = (row?: Row) => !!row && row.payload !== "{}";
  if (legacy(read())) {
    const file = sql.location();
    if (file) sql.prepare("VACUUM INTO ?").run(`${file}.before-split-${Date.now()}.bak`);
  }
  transaction(sql, "BEGIN IMMEDIATE", () => {
    const row = read();
    if (row && !legacy(row)) return;
    if (!row && !seed) throw new Error("앱 데이터가 없습니다.");
    const source = row ? JSON.parse(row.payload) as Database : seed!();
    const revision = row?.revision ?? 0;
    const insert = sql.prepare("INSERT INTO app_data(name, revision, payload) VALUES (?, ?, ?)");
    for (const [name, value] of Object.entries(source)) {
      if (value !== undefined) insert.run(name, revision, JSON.stringify(value));
    }
    if (row) sql.exec("UPDATE app_state SET payload = '{}' WHERE id = 1");
    else sql.exec("INSERT INTO app_state(id, payload) VALUES (1, '{}')");
  });
}

function load(sql: DatabaseSync): Cache {
  const cache = caches.get(sql);
  const revision = () => Number(sql.prepare("SELECT revision FROM app_state WHERE id = 1").get()?.revision);
  if (cache && cache.revision === revision()) return cache;
  return transaction(sql, "BEGIN", () => {
    const fresh: Cache = { revision: revision(), rows: new Map() };
    const one = sql.prepare("SELECT payload FROM app_data WHERE name = ?");
    for (const head of sql.prepare("SELECT name, revision FROM app_data ORDER BY rowid").all()) {
      const name = String(head.name);
      const kept = cache?.rows.get(name);
      fresh.rows.set(name, kept?.revision === Number(head.revision) ? kept
        : { revision: Number(head.revision), payload: String(one.get(name)?.payload) });
    }
    caches.set(sql, fresh);
    return fresh;
  });
}

export function readState(sql: DatabaseSync): Database {
  const { revision, rows } = load(sql);
  if (!rows.size) throw new Error("앱 데이터를 읽을 수 없습니다.");
  const db = {};
  const texts = new Map<string, string>();
  for (const [name, { payload }] of rows) {
    texts.set(name, payload);
    const set = (value: unknown) => Object.defineProperty(db, name, { value, writable: true, enumerable: true, configurable: true });
    Object.defineProperty(db, name, {
      enumerable: true,
      configurable: true,
      get() {
        const value = JSON.parse(payload);
        set(value);
        return value;
      },
      set,
    });
  }
  snapshots.set(db, { revision, texts });
  return db as Database;
}

/** 달라진 목록만 저장한다. 그 사이 다른 요청이 저장했으면 false를 돌려주고 아무것도 쓰지 않는다. */
export function writeState(sql: DatabaseSync, db: Database): boolean {
  const snapshot = snapshots.get(db);
  if (!snapshot) throw new Error("DB 버전을 확인할 수 없습니다.");
  const { revision, texts } = snapshot;
  const changed = new Map<string, string>();
  for (const [name, property] of Object.entries(Object.getOwnPropertyDescriptors(db))) {
    if (property.get || property.value === undefined) continue; // 읽지 않은 목록은 바뀌지 않았다.
    const payload = JSON.stringify(property.value);
    if (payload !== texts.get(name)) changed.set(name, payload);
  }
  const next = revision + 1;
  const saved = transaction(sql, "BEGIN IMMEDIATE", () => {
    const result = sql.prepare("UPDATE app_state SET revision = ? WHERE id = 1 AND revision = ?").run(next, revision);
    if (!result.changes) return false;
    const upsert = sql.prepare(`INSERT INTO app_data(name, revision, payload) VALUES (?, ?, ?)
      ON CONFLICT(name) DO UPDATE SET revision = excluded.revision, payload = excluded.payload`);
    for (const [name, payload] of changed) upsert.run(name, next, payload);
    return true;
  });
  if (saved) snapshots.set(db, { revision: next, texts: new Map([...texts, ...changed]) });
  return saved;
}

/** 되돌린 저장 내용이 남지 않도록 읽어 둔 행을 버린다. */
export function forgetState(sql: DatabaseSync): void {
  caches.delete(sql);
}
