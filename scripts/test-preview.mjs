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
const home = direct.body.toString();
assert.doesNotMatch(home, /영상 제작 부업, (크레비오|셀러브리티)에서 시작하세요/);
// 과거에 장기 캐시된 개발용 page.js가 새 스타일과 섞이지 않는지 확인한다.
const pageScript = home.match(/<script [^>]*src="(\/_next\/static\/chunks\/app\/page\.js\?[^"]+)"/)?.[1];
assert.ok(pageScript, "미리보기 메인 스크립트 주소에 버전 누락");
const script = await request(pageScript.replaceAll("&amp;", "&"), local);
assert.equal(script.status, 200);
assert.match(script.headers["cache-control"] ?? "", /no-store/);
const mobileArt = home.match(/<source [^>]*srcSet="(\/building\/[a-z]+\/mobile\.webp)"/i)?.[1];
assert.ok(mobileArt, "모바일 빌딩 그림 누락");
assert.equal((await request(mobileArt, local)).headers["content-type"], "image/webp");
const section = home.match(/<nav [^>]*aria-label="서비스 정보"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
assert.ok(section);
assert.equal(section.match(/<(?:button|a)\b/g)?.length, 4);
for (const label of ["이용약관", "개인정보처리방침", "사업자 정보", "서비스 소개서"]) assert.ok(section.includes(label));
assert.doesNotMatch(section, /video-request/);
const defaultUrl = home.match(/<meta property="og:url" content="([^"]+)"/)?.[1];
assert.ok(defaultUrl);
checkCard(direct, defaultUrl);
checkCard(await request("/", tunnel, { "x-forwarded-proto": "https" }), "https://" + tunnel);
const localLogin = await request("/login", local);
const tunnelLogin = await request("/login?ref=test", tunnel, { "x-forwarded-proto": "https", "cf-ray": "test" });
const forwarded = await request("/login", local, { "x-forwarded-host": tunnel });
checkCard(tunnelLogin, "https://" + tunnel, "/login");
checkCard(forwarded, "https://" + tunnel, "/login");
for (const response of [localLogin, tunnelLogin, forwarded]) {
  assert.equal(response.status, 200);
  const html = response.body.toString();
  const form = html.match(/<form\b[^>]*>[\s\S]*?<\/form>/g)?.find(item => item.includes('name="account"'));
  if (process.env.CELEBRITY_DEMO_LOGIN === "0") {
    assert.equal(form, undefined);
    continue;
  }
  assert.ok(form, "테스트 로그인 버튼 누락");
  assert.doesNotMatch(form, /<input(?![^>]*type="hidden")/);
  for (const role of ["creator", "buyer", "admin"]) assert.ok(form.includes(`value="${role}"`));
}
const proxied = await request("/login", local, { "cf-ray": "test" });
assert.equal(proxied.status, 200);
assert.doesNotMatch(proxied.body.toString(), /계정별 테스트 로그인/);
const unknown = await request("/login", tunnel + ".example.org");
assert.doesNotMatch(unknown.body.toString(), /계정별 테스트 로그인/);
checkCard(await request("/", tunnel + ".example.org"), defaultUrl);
const image = await request("/crevio-share.jpg", tunnel);
assert.equal(image.status, 200);
assert.equal(image.headers["content-type"], "image/jpeg");
assert.deepEqual(image.body, await readFile(new URL("../public/crevio-share.jpg", import.meta.url)));
console.log("미리보기 캐시, 모바일 빌딩, 하단 4개 링크, 공유 카드와 테스트 로그인 허용 범위 확인 완료");
