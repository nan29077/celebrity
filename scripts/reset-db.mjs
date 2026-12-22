import { DatabaseSync } from "node:sqlite";
import { existsSync, renameSync } from "node:fs";
import { join } from "node:path";

// 서버가 정지된 상태에서만 실행한다. 원본 파일은 백업으로 보존한다.
const file = join(process.cwd(), "data", "celebrity", "preview.sqlite");
if (existsSync(file)) {
  const db = new DatabaseSync(file);
  db.exec("BEGIN EXCLUSIVE; COMMIT");
  db.close();
  const backup = file + "." + Date.now() + ".bak";
  renameSync(file, backup);
  console.log("미리보기 DB를 보관했습니다.", backup);
} else {
  console.log("다음 로컬 실행 시 새 미리보기 DB가 생성됩니다.");
}
