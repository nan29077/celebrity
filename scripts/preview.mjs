import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdirSync, openSync, closeSync } from "node:fs";
import { createServer } from "node:http";
import { connect, createServer as createPipe } from "node:net";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { setTimeout as delay } from "node:timers/promises";

const root = join(import.meta.dirname, "..");
const port = 3070;
const url = `http://localhost:${port}/`;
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
  let handler;
  const handle = (req, res) => handler ? handler(req, res) : res.writeHead(503, { "Retry-After": 2 }).end();
  const server = createServer(handle);
  const ipv6 = createServer(handle);
  const commands = createPipe(socket => {
    socket.on("error", () => socket.destroy());
    socket.once("data", async data => {
      if (data.toString() !== "stop") return socket.end(status);
      status = "stopping";
      commands.close();
      const finish = () => socket.end("stopped", () => process.exit(0));
      const timer = setTimeout(finish, 5000);
      for (const listener of [server, ipv6]) {
        listener.close();
        listener.closeAllConnections();
      }
      try { await app?.close(); } finally { clearTimeout(timer); finish(); }
    });
  });
  await new Promise((resolve, reject) => commands.once("error", reject).listen(pipe, resolve));
  const { default: next } = await import("next");
  app = next({ dev: true, hostname: "localhost", port, dir: root, httpServer: server });
  // Next는 한 서버에만 개발용 웹소켓을 연결한다. 두 루프백에서 같은 핸들러를 쓴다.
  ipv6.on("upgrade", (...args) => server.emit("upgrade", ...args));
  await once(server.listen(port, "127.0.0.1"), "listening");
  try {
    await once(ipv6.listen(port, "::1"), "listening");
  } catch (error) {
    if (!["EADDRNOTAVAIL", "EAFNOSUPPORT"].includes(error.code)) throw error;
  }
  await app.prepare();
  handler = app.getRequestHandler();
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

// 주소 발급과 DNS 등록 시점이 다를 수 있어 외부 응답에서 공유 태그까지 확인한다.
async function checkTunnel(origin, signal) {
  const started = Date.now();
  let lastNotice = 0;
  while (!signal.aborted) {
    let reason;
    try {
      const response = await fetch(origin, {
        redirect: "error",
        signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
      });
      const head = (await response.text()).split("</head>")[0];
      if (response.ok && head.includes(`property="og:image" content="${origin}/crevio-share.jpg"`)) {
        console.log("\n외부 접속 확인 완료. 아래 주소를 공유하세요.\n" + origin + "\n");
        return;
      }
      reason = response.ok ? "크레비오 공유 정보 확인 중" : `HTTP ${response.status}`;
    } catch (error) {
      if (signal.aborted) return;
      reason = error.cause?.code === "ENOTFOUND" ? "DNS 등록 대기 중" : "외부 연결 대기 중";
    }
    if (Date.now() - lastNotice >= 30_000) {
      const seconds = Math.round((Date.now() - started) / 1000);
      console.log(`${reason} (${seconds}초). 이 창을 열어 두세요. 자동으로 다시 확인합니다.`);
      lastNotice = Date.now();
    }
    await delay(5_000, undefined, { ref: false });
  }
}

async function tunnel() {
  // 미리보기가 종료되면 이 창에서 만든 터널도 닫아 3070을 나중에 쓰는 앱이 공개되지 않게 한다.
  const preview = connect(pipe);
  await once(preview, "connect");
  const child = spawn("cloudflared.exe", ["tunnel", "--no-autoupdate", "--url", `http://127.0.0.1:${port}`], {
    windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
  });
  const controller = new AbortController();
  let origin;
  for (const input of [child.stdout, child.stderr]) {
    createInterface({ input }).on("line", line => {
      const address = line.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/i)?.[0];
      if (address && !origin) {
        origin = address;
        void checkTunnel(origin, controller.signal);
      } else if (!address && /\bERR\b|error|failed/i.test(line)) {
        console.error(line);
      }
    });
  }
  preview.on("error", () => preview.destroy());
  preview.on("close", () => child.kill());
  try {
    const [code] = await once(child, "exit");
    if (code !== 0 && !preview.destroyed) throw new Error("Cloudflare 터널 연결을 확인해 주세요.");
  } finally {
    controller.abort();
    preview.destroy();
  }
}

try {
  switch (process.argv[2]) {
    case "serve": await serve(); break;
    case "start": await start(); break;
    case "tunnel": await tunnel(); break;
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
