import { statSync } from "node:fs";
import { resolve } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";
import films from "../src/data/market-films.json" with { type: "json" };
import { addMarketSamples, liveDemos } from "../src/lib/market-samples.ts";

// 경로를 명시하고 --apply를 붙였을 때만 변경한다. 실행 중인 앱과 같은 쓰기 잠금을 사용한다.
const [file, option, ...extra] = process.argv.slice(2);
if (!file?.endsWith(".sqlite") || (option && option !== "--apply") || extra.length) {
  throw new Error("node scripts/import-market-samples.mjs data/celebrity/preview.sqlite [--apply]");
}
const path = resolve(file);
const apply = option === "--apply";
if (!statSync(path).isFile()) throw new Error("기존 SQLite 파일을 지정하세요.");

function verifyMedia() {
  for (const { slug } of films) {
    const dir = `public/market-media/${slug}`;
    const assets = [
      `${dir}/short.mp4`, `${dir}/short.webp`, `${dir}/replay.mp4`, `${dir}/replay.webp`,
      `media/market-originals/market-${slug}.mp4`,
    ];
    if (liveDemos.has(slug)) assets.push(`${dir}/product.webp`, `${dir}/live.mp4`);
    for (const asset of assets) {
      const info = statSync(resolve(import.meta.dirname, "..", asset), { throwIfNoEntry: false });
      if (!info?.isFile() || !info.size) throw new Error(`마켓 미디어 파일을 확인하세요. ${asset}`);
    }
  }
}

const sql = new DatabaseSync(path, { readOnly: !apply, timeout: 5000 });
try {
  if (apply) sql.exec("BEGIN IMMEDIATE");
  const row = sql.prepare("SELECT revision, payload FROM app_state WHERE id = 1").get();
  if (!row) throw new Error("크레비오 앱 데이터가 없습니다.");
  const db = JSON.parse(row.payload);
  const { shorts, replays, streams } = addMarketSamples(db, films);
  verifyMedia();
  if (apply && (shorts || replays || streams)) {
    // 쓰기 잠금을 유지한 채 별도 읽기 연결로 변경 직전의 DB 전체를 백업한다.
    const backupPath = `${path}.market-${Date.now()}.bak`;
    const reader = new DatabaseSync(path, { readOnly: true });
    try {
      await backup(reader, backupPath);
    } finally {
      reader.close();
    }
    console.log("백업 완료", backupPath);
    const result = sql.prepare(
      "UPDATE app_state SET payload = ?, revision = revision + 1 WHERE id = 1 AND revision = ?"
    ).run(JSON.stringify(db), row.revision);
    if (result.changes !== 1) throw new Error("다른 변경 사항이 있습니다. 다시 실행하세요.");
  }
  if (apply) sql.exec("COMMIT");
  console.log(path, apply ? "추가 완료" : "추가 예정", `숏폼 ${shorts}개, 다시보기 ${replays}개, 테스트 라이브 ${streams}개`);
} catch (error) {
  if (sql.isTransaction) sql.exec("ROLLBACK");
  throw error;
} finally {
  sql.close();
}
