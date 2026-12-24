import type { BuyerWallet, Database, Profile } from "./schema";

export type MarketBalance = Pick<BuyerWallet, "point_balance" | "discount_balance">;

export function marketBalance(db: Database, user: Profile | null): MarketBalance | null {
  if (user?.role !== "buyer") return null;
  const wallet = db.buyer_wallets.find((w) => w.buyer_id === user.id);
  return { point_balance: wallet?.point_balance ?? 0, discount_balance: wallet?.discount_balance ?? 0 };
}

// 결제창과 실제 차감 시 같은 기준을 쓴다. 잔여 포인트가 음수면 그만큼 충전이 필요하다.
export function marketQuote(price: number, balance: MarketBalance, useDiscount: boolean) {
  const discount = useDiscount ? Math.min(price, Math.max(0, balance.discount_balance)) : 0;
  const points = price - discount;
  return { price, discount, points, remaining: balance.point_balance - points };
}

export type MarketQuote = ReturnType<typeof marketQuote>;
