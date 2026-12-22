/** 폼에서 받은 값을 0 이상 정수로 바꾼다. 숫자가 아니면 0 */
export function wholeNumber(value: unknown, max = 1_000_000_000): number {
  const n = Math.floor(Number(value ?? 0));
  return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0;
}

/** 외부 링크는 http(s)만 받는다. */
export function isWebUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2000) return false;
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

/** 앱 안의 경로(/로 시작) 또는 http(s) 주소 */
export function isLink(value: unknown): value is string {
  return isWebUrl(value) || (typeof value === "string" && value.length <= 2000 && /^\/(?![/\\])/.test(value));
}

/** 요청 본문의 글을 다듬는다. 글이 아니거나 비었거나 너무 길면 null */
export function cleanText(value: unknown, max = 2000): string | null {
  const text = typeof value === "string" ? value.trim() : "";
  return text && text.length <= max ? text : null;
}
