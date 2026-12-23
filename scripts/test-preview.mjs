// 미리보기 시작.bat 실행 후 사용한다. 외부에 연결하지 않고 터널 요청 헤더만 재현한다.
import assert from "node:assert/strict";
import { get } from "node:http";
import { readFile } from "node:fs/promises";

const local = "localhost:3070";
const tunnel = "crevio-share-preview-test.trycloudflare.com";

function request(path, host, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = get({
      hostname: "127.0.0.1", port: 3070, path,
      headers: { host, "user-agent": "kakaotalk-scrap/1.0", ...headers },
    }, res => {
      const chunks = [];
      res.on("data", chunk => chunks.push(chunk));
      res.on("error", reject);
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on("error", reject);
    req.setTimeout(60_000, () => req.destroy(new Error("미리보기 응답 시간 초과")));
  });
}

function checkCard(response, origin, path = "") {
  assert.equal(response.status, 200);
  const html = response.body.toString();
  const head = html.slice(0, html.indexOf("</head>"));
  for (const tag of [
    `<link rel="canonical" href="${origin}${path}"`,
    `<meta property="og:url" content="${origin}${path}"`,
    '<meta property="og:title" content="크레비오 · 콘텐츠가 수익이 되는 곳"',
    `<meta property="og:image" content="${origin}/crevio-share.jpg"`,
    `<meta name="twitter:image" content="${origin}/crevio-share.jpg"`,
  ]) assert.ok(head.includes(tag), `공유 태그 누락: ${tag}`);
}

const direct = await request("/", local);
assert.equal(direct.status, 200);
const defaultUrl = direct.body.toString().match(/<meta property="og:url" content="([^"]+)"/)?.[1];
assert.ok(defaultUrl);
checkCard(direct, defaultUrl);
checkCard(await request("/", tunnel, { "x-forwarded-proto": "https" }), "https://" + tunnel);
const login = await request("/login?ref=test", local, { "x-forwarded-host": tunnel });
checkCard(login, "https://" + tunnel, "/login");
assert.doesNotMatch(login.body.toString(), /계정별 테스트 로그인/);
const proxied = await request("/login", local, { "cf-ray": "test" });
assert.equal(proxied.status, 200);
assert.doesNotMatch(proxied.body.toString(), /계정별 테스트 로그인/);
checkCard(await request("/", tunnel + ".example.org"), defaultUrl);
const image = await request("/crevio-share.jpg", tunnel);
assert.equal(image.status, 200);
assert.equal(image.headers["content-type"], "image/jpeg");
assert.deepEqual(image.body, await readFile(new URL("../public/crevio-share.jpg", import.meta.url)));
console.log("로컬·터널 공유 태그, 공유 이미지, 외부 테스트 로그인 차단 확인 완료");
