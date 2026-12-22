// 비밀번호 대입을 막는다. 같은 계정으로 짧은 시간에 여러 번 틀리면 잠시 멈춘다.
// 서버 하나로 실행하는 앱이라 메모리에 두며, 재시작하면 초기화된다.

const LIMIT = 10;
const WINDOW = 10 * 60 * 1000;
const failures = new Map<string, { count: number; until: number }>();

/** 더 시도할 수 없으면 남은 분, 시도할 수 있으면 0 */
export function loginWait(key: string, limit = LIMIT): number {
  const entry = failures.get(key);
  if (!entry || entry.until <= Date.now()) return 0;
  return entry.count >= limit ? Math.ceil((entry.until - Date.now()) / 60_000) : 0;
}

export function loginFailed(key: string): void {
  const now = Date.now();
  if (failures.size > 5000) for (const [k, v] of failures) if (v.until <= now) failures.delete(k);
  const entry = failures.get(key);
  failures.set(key, { count: entry && entry.until > now ? entry.count + 1 : 1, until: now + WINDOW });
}

export function loginSucceeded(key: string): void {
  failures.delete(key);
}
