import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, openSync, closeSync } from "node:fs";
import { createServer } from "node:http";
import { connect, createServer as createPipe } from "node:net";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const root = join(import.meta.dirname, "..");
const host = "127.0.0.1";
const port = 3070;
const url = `http://${host}:${port}/`;
// 폴더별로 별도 제어 채널을 쓴다. 포트나 프로세스 이름으로 다른 서버를 종료하지 않는다.
const key = createHash("sha256").update(root.toLowerCase()).digest("hex").slice(0, 24);
const pipe = `\\\\.\\pipe\\crevio-${key}`;
const logFile = join(root, ".local", "preview.log");

function control(command) {
  return new Promise((resolve, reject) => {
    const socket = connect(pipe, () => socket.write(command));
    socket.setTimeout(15_000, () => socket.destroy(new Error("미리보기 서버가 응답하지 않습니다.")));
    socket.once("data", data => resolve(data.toString()));
    socket.once("error", error => {
      if (["ENOENT", "ECONNREFUSED"].includes(error.code)) resolve("off");
      else reject(error);
    });
    socket.once("close", () => resolve("off"));
  });
}

async function serve() {
  process.env.NODE_ENV = "development";
  let status = "starting";
  let app;
  let server;
  const commands = createPipe(socket => {
    socket.on("error", () => socket.destroy());
    socket.once("data", async data => {
      if (data.toString() !== "stop") return socket.end(status);
      status = "stopping";
      commands.close();
      const finish = () => socket.end("stopped", () => process.exit(0));
      const timer = setTimeout(finish, 5000);
      server?.close();
      server?.closeAllConnections();
      try { await app?.close(); } finally { clearTimeout(timer); finish(); }
    });
  });
  await new Promise((resolve, reject) => commands.once("error", reject).listen(pipe, resolve));
  const { default: next } = await import("next");
  app = next({ dev: true, hostname: host, port, dir: root });
  const handler = app.getRequestHandler();
  server = createServer((req, res) => handler(req, res));
  await new Promise((resolve, reject) => server.once("error", reject).listen(port, host, resolve));
  await app.prepare();
  const response = await fetch(url);
  if (!response.ok || !(await response.text()).includes("크레비오")) {
    throw new Error("크레비오 메인 화면을 열 수 없습니다.");
  }
  status = "ready";
}

async function start() {
  console.log("크레비오 미리보기를 준비하고 있습니다. 첫 실행은 조금 더 걸릴 수 있습니다.");
  let state = await control("status");
  let child;
  if (state === "off") {
    mkdirSync(join(root, ".local"), { recursive: true });
    const log = openSync(logFile, "a");
    child = spawn(process.execPath, [import.meta.filename, "serve"], {
      cwd: root, detached: true, windowsHide: true, stdio: ["ignore", log, log],
    });
    closeSync(log);
    child.unref();
  }
  const deadline = Date.now() + 180_000;
  while (state !== "ready") {
    if (Date.now() > deadline || (child?.exitCode != null && state === "off")) {
      throw new Error(`3070번 포트 사용 여부와 실행 기록을 확인해 주세요.\n${logFile}`);
    }
    if (state === "stopping" || (!child && state === "off")) throw new Error("미리보기 서버가 종료됐습니다.");
    await delay(500);
    state = await control("status");
  }
  console.log("크레비오 미리보기가 준비됐습니다.", url);
}

try {
  switch (process.argv[2]) {
    case "serve": await serve(); break;
    case "start": await start(); break;
    case "stop":
      console.log(await control("stop") === "off"
        ? "이 폴더에서 실행 중인 크레비오 미리보기가 없습니다."
        : "크레비오 미리보기를 종료했습니다.");
      break;
    default: throw new Error("미리보기 시작 또는 종료 배치 파일을 사용해 주세요.");
  }
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
