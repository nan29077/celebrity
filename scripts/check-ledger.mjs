import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ledgerIssues } from "../src/lib/ledger.ts";
import { readState } from "../src/lib/state-store.ts";

// 지갑 잔액과 거래 내역의 합을 대조한다. 읽기 전용으로 열어 데이터를 바꾸지 않는다.
let failed = false;
for (const name of ["preview.sqlite", "app.sqlite", "pg-review.sqlite", "sandbox.sqlite"]) {
  const file = join(process.cwd(), "data", "celebrity", name);
  if (!existsSync(file)) continue;
  const sql = new DatabaseSync(file, { readOnly: true });
  const issues = ledgerIssues(readState(sql));
  sql.close();
  console.log(`${name}: ${issues.length ? `맞지 않는 지갑 ${issues.length}건` : "모든 잔액이 거래 내역과 같습니다."}`);
  for (const issue of issues) console.log("  - " + issue);
  failed ||= issues.length > 0;
}
if (failed) process.exitCode = 1;
