import { store } from "./db";

// 라이브 채팅과 시청 기록. 몇 초마다 쌓이므로 앱 상태(JSON)와 나눠 별도 표에 저장한다.

export interface LiveMessage {
  id: number;
  name: string;
  text: string;
  at: string;
  /** 요청한 회원이 쓴 글 */
  mine: boolean;
  /** 방송한 크리에이터가 쓴 글 */
  host: boolean;
}

const PAGE = 50;
/** 이 시간 안에 신호를 보낸 사람을 시청 중으로 센다. */
const PRESENCE = 20_000;

let ready: ReturnType<typeof store> | undefined;
function sql() {
  const db = store();
  if (ready !== db) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS live_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        broadcast_id TEXT NOT NULL, user_id TEXT NOT NULL, name TEXT NOT NULL,
        text TEXT NOT NULL, created_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS live_messages_room ON live_messages(broadcast_id, id);
      CREATE TABLE IF NOT EXISTS live_viewers (
        broadcast_id TEXT NOT NULL, viewer TEXT NOT NULL, seen_at INTEGER NOT NULL,
        PRIMARY KEY (broadcast_id, viewer)
      );
    `);
    ready = db;
  }
  return db;
}

/** after 다음의 글. after가 없으면 최근 글부터 보낸다. */
export function liveMessages(broadcast: { id: string; creator_id: string }, userId: string | undefined, after = 0): LiveMessage[] {
  return sql().prepare(
    "SELECT * FROM live_messages WHERE broadcast_id = ? AND id > ? AND deleted = 0 ORDER BY id DESC LIMIT ?"
  ).all(broadcast.id, after, PAGE).reverse().map((row) => ({
    id: Number(row.id),
    name: String(row.name),
    text: String(row.text),
    at: new Date(Number(row.created_at)).toISOString(),
    mine: row.user_id === userId,
    host: row.user_id === broadcast.creator_id,
  }));
}

/** 이미 받아 간 화면에서도 지울 수 있도록 최근에 삭제한 글 번호를 알려 준다. */
export function deletedMessages(broadcastId: string): number[] {
  return sql().prepare("SELECT id FROM live_messages WHERE broadcast_id = ? AND deleted = 1 ORDER BY id DESC LIMIT 100")
    .all(broadcastId).map((row) => Number(row.id));
}

/** 1초에 한 번만 받는다. 너무 빠르면 false */
export function addMessage(broadcastId: string, user: { id: string; name: string }, text: string): boolean {
  const now = Date.now();
  return !!sql().prepare(`
    INSERT INTO live_messages(broadcast_id, user_id, name, text, created_at)
    SELECT ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM live_messages WHERE broadcast_id = ? AND user_id = ? AND created_at > ?)
  `).run(broadcastId, user.id, user.name, text, now, broadcastId, user.id, now - 1000).changes;
}

export function deleteMessage(broadcastId: string, id: number): void {
  sql().prepare("UPDATE live_messages SET deleted = 1 WHERE broadcast_id = ? AND id = ?").run(broadcastId, id);
}

export function markViewer(broadcastId: string, viewer: string): void {
  sql().prepare(`
    INSERT INTO live_viewers(broadcast_id, viewer, seen_at) VALUES (?, ?, ?)
    ON CONFLICT DO UPDATE SET seen_at = excluded.seen_at
  `).run(broadcastId, viewer, Date.now());
}

export function watching(broadcastId: string): number {
  return Number(sql().prepare("SELECT COUNT(*) AS n FROM live_viewers WHERE broadcast_id = ? AND seen_at > ?")
    .get(broadcastId, Date.now() - PRESENCE)?.n ?? 0);
}

export function roomTotals(broadcastId: string): { viewers: number; messages: number } {
  const row = sql().prepare(`
    SELECT (SELECT COUNT(*) FROM live_viewers WHERE broadcast_id = :id) AS viewers,
           (SELECT COUNT(*) FROM live_messages WHERE broadcast_id = :id AND deleted = 0) AS messages
  `).get({ id: broadcastId });
  return { viewers: Number(row?.viewers ?? 0), messages: Number(row?.messages ?? 0) };
}

/** 지운 방송의 채팅과 시청 기록을 함께 지운다. */
export function clearRoom(broadcastId: string): void {
  sql().prepare("DELETE FROM live_messages WHERE broadcast_id = ?").run(broadcastId);
  sql().prepare("DELETE FROM live_viewers WHERE broadcast_id = ?").run(broadcastId);
}
