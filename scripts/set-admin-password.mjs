import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { hashPassword } from "../src/lib/crypto.ts";
import { prepareState, readState, writeState } from "../src/lib/state-store.ts";

// 심사와 일반 운영 계정은 각 환경의 DB에서 설정한다. 미리보기 DB는 건드리지 않는다.
const provider = process.env.CELEBRITY_PAYMENT_PROVIDER;
const file = join(process.cwd(), "data", "celebrity", provider === "review" ? "pg-review.sqlite" : provider === "sandbox" ? "sandbox.sqlite" : "app.sqlite");
if (!existsSync(file)) {
  console.error("아직 DB가 없습니다. npm run build, npm start로 앱을 한 번 연 뒤 다시 실행하세요.");
  process.exit(1);
}

const input = createInterface({ input: process.stdin });
const lines = input[Symbol.asyncIterator]();
const ask = async (question) => {
  process.stdout.write(question);
  return (await lines.next()).value ?? "";
};
const email = (await ask("관리자 이메일: ")).trim().toLowerCase();
const password = await ask("새 비밀번호 (9자 이상, 화면에 보입니다): ");
input.close();
if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("이메일 형식을 확인하세요.");
if (password.length < 9 || password.length > 100) throw new Error("비밀번호는 9자 이상 100자 이하로 입력하세요.");

const sql = new DatabaseSync(file);
sql.exec("PRAGMA busy_timeout = 5000");
prepareState(sql);
sql.exec("BEGIN IMMEDIATE");
try {
  const db = readState(sql);
  const admins = db.profiles.filter((p) => p.role === "admin");
  const admin = admins.find((p) => p.email.toLowerCase() === email) ?? admins[0];
  if (!admin) throw new Error("최고관리자 계정을 찾을 수 없습니다.");
  if (db.profiles.some((p) => p.id !== admin.id && p.email.toLowerCase() === email)) throw new Error("다른 회원이 쓰는 이메일입니다.");
  admin.email = email;
  admin.password_hash = hashPassword(password);
  admin.updated_at = new Date().toISOString();
  if (!writeState(sql, db)) throw new Error("다른 변경 사항이 있습니다. 다시 실행하세요.");
  sql.exec("COMMIT");
  console.log(`${email} 계정으로 로그인할 수 있습니다.`);
} catch (error) {
  sql.exec("ROLLBACK");
  throw error;
} finally {
  sql.close();
}
