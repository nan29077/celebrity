import { SubmitButton } from "@/components/form";
import { toggleSaleAction } from "@/lib/actions/shorts-market-actions";

/** 승인된 영상의 판매를 크리에이터가 멈추거나 다시 시작한다. */
export function SaleToggle({ id, paused }: { id: string; paused: boolean }) {
  return (
    <form action={toggleSaleAction}>
      <input type="hidden" name="item_id" value={id} />
      <input type="hidden" name="paused" value={paused ? "0" : "1"} />
      <SubmitButton size="sm" variant={paused ? "primary" : "outline"}>{paused ? "판매 다시 시작" : "판매 멈추기"}</SubmitButton>
    </form>
  );
}
