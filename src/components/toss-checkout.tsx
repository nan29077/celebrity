"use client";

import Script from "next/script";
import { useEffect, useState } from "react";
import { Button, Card } from "@/components/ui";
import { formatKRW } from "@/lib/money";

interface TossPayments {
  payment(options: { customerKey: string }): {
    requestPayment(options: {
      method: "CARD";
      amount: { currency: "KRW"; value: number };
      orderId: string;
      orderName: string;
      successUrl: string;
      failUrl: string;
    }): Promise<void>;
  };
}
type TossFactory = { (clientKey: string): TossPayments; ANONYMOUS: string };

/** 토스페이먼츠 결제창. 카드와 간편결제를 지원한다. */
export function TossCheckout({ clientKey, paymentId, amount, orderName, next }: {
  clientKey: string;
  paymentId: string;
  amount: number;
  orderName: string;
  next: string;
}) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  // 결제창을 허용하는 보안 정책은 이 화면을 새로 열 때 적용된다. 앱 안에서 이동해 왔으면 한 번 새로 연다.
  useEffect(() => {
    const [entry] = performance.getEntriesByType("navigation");
    if (entry && new URL(entry.name).pathname !== location.pathname) location.reload();
  }, []);

  async function pay() {
    setError("");
    const base = `${location.origin}/payment/${paymentId}`;
    const query = `next=${encodeURIComponent(next)}`;
    try {
      const factory = (window as unknown as { TossPayments: TossFactory }).TossPayments;
      await factory(clientKey).payment({ customerKey: factory.ANONYMOUS }).requestPayment({
        method: "CARD",
        amount: { currency: "KRW", value: amount },
        orderId: paymentId,
        orderName,
        successUrl: `${base}/confirm?${query}`,
        failUrl: `${base}?${query}`,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "결제창을 열지 못했습니다.");
    }
  }

  return (
    <Card>
      <Script src="https://js.tosspayments.com/v2/standard" onReady={() => setReady(true)}
        onError={() => setError("결제창을 불러오지 못했습니다. 새로고침해 주세요.")} />
      <h2 className="text-lg font-bold text-gray-900">{orderName}</h2>
      <p className="mt-1 text-2xl sm:text-3xl font-extrabold text-accent-600">{formatKRW(amount)}</p>
      <Button className="mt-5 w-full px-3" onClick={pay} disabled={!ready}>{ready || error ? "카드·간편결제로 결제하기" : "결제창 준비 중..."}</Button>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    </Card>
  );
}
