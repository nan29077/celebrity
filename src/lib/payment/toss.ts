// 토스페이먼츠 코어 API. 브라우저에서 결제창을 연 뒤 서버가 승인해야 결제가 끝난다.
// 문서: https://docs.tosspayments.com/reference

const API = "https://api.tosspayments.com/v1/payments";

interface TossPayment {
  paymentKey: string;
  orderId: string;
  status: string;
  totalAmount: number;
}

async function call(path: string, body?: unknown, idempotencyKey?: string): Promise<{ ok: boolean; data: Partial<TossPayment> & { message?: string } }> {
  // 시크릿 키가 사용자 ID이고 비밀번호는 비운다.
  const key = Buffer.from(`${process.env.CELEBRITY_TOSS_SECRET_KEY}:`).toString("base64");
  const res = await fetch(API + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Basic ${key}`,
      "Content-Type": "application/json",
      ...(idempotencyKey && { "Idempotency-Key": idempotencyKey }),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(60_000),
  });
  return { ok: res.ok, data: await res.json().catch(() => ({})) };
}

export type ApproveResult = { ok: true; paymentKey: string } | { ok: false; message: string };

/** 결제 승인. 응답을 못 받았거나 이미 승인된 결제는 주문번호로 다시 조회해 확인한다. */
export async function approveToss(order: { paymentKey: string; orderId: string; amount: number }): Promise<ApproveResult> {
  const done = (p: Partial<TossPayment>) =>
    p.status === "DONE" && p.orderId === order.orderId && p.totalAmount === order.amount && !!p.paymentKey;
  let message = "결제 승인 결과를 확인하지 못했습니다. 잠시 뒤 다시 시도해 주세요.";
  try {
    const { ok, data } = await call("/confirm", order, order.paymentKey);
    if (ok && done(data)) return { ok: true, paymentKey: data.paymentKey! };
    if (!ok && data.message) message = data.message;
  } catch (error) {
    console.error("토스페이먼츠 승인 요청 실패:", error);
  }
  try {
    const { ok, data } = await call(`/orders/${encodeURIComponent(order.orderId)}`);
    if (ok && done(data)) return { ok: true, paymentKey: data.paymentKey! };
  } catch (error) {
    console.error("토스페이먼츠 결제 조회 실패:", error);
  }
  return { ok: false, message };
}

export async function cancelToss(paymentKey: string, reason: string): Promise<boolean> {
  try {
    const { ok, data } = await call(`/${encodeURIComponent(paymentKey)}/cancel`, { cancelReason: reason.slice(0, 200) }, `cancel-${paymentKey}`);
    if (!ok) console.error("토스페이먼츠 결제 취소 실패:", data.message);
    return ok;
  } catch (error) {
    console.error("토스페이먼츠 결제 취소 실패:", error);
    return false;
  }
}
