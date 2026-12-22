import { acceptApplicationAction, reviewDeliveryAction } from "@/lib/actions/request-actions";
import { formatKRW } from "@/lib/money";
import { nameOf } from "@/lib/queries";
import type { CustomVideoRequest, Database } from "@/lib/schema";
import { SubmitButton } from "@/components/form";

/** 의뢰자가 보는 신청자 목록과 결과물 검수 */
export function RequestProgress({ db, request }: { db: Database; request: CustomVideoRequest }) {
  const applications = db.custom_video_applications.filter((a) => a.request_id === request.id && a.status === "applied");
  const deliveries = db.custom_video_deliveries.filter((d) => d.request_id === request.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <div className="mt-4 space-y-3 border-t border-gray-100 pt-4 text-sm">
      {request.status === "open" && applications.length === 0 && <p className="text-gray-600">크리에이터에게 공개되었습니다. 신청을 기다리고 있어요.</p>}
      {request.status === "open" && applications.map((app) => (
        <form key={app.id} action={acceptApplicationAction} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gray-50 p-4">
          <input type="hidden" name="application_id" value={app.id} />
          <div className="min-w-0 flex-1">
            <strong className="text-gray-900">{nameOf(db, app.creator_id)}</strong>
            <span className="ml-2 font-bold text-accent-700">{formatKRW(app.proposed_price ?? request.budget)}</span>
            <p className="mt-1 whitespace-pre-wrap break-words text-gray-600">{app.proposal_message}</p>
          </div>
          <SubmitButton size="sm">선정하고 작업비 예치</SubmitButton>
        </form>
      ))}
      {request.assigned_creator_id && (
        <p className="text-gray-600">
          작업자 <strong className="text-gray-900">{nameOf(db, request.assigned_creator_id)}</strong>
          {!!request.escrow_amount && <> · 작업비 {formatKRW(request.escrow_amount)}</>}
        </p>
      )}
      {deliveries.map((delivery) => (
        <div key={delivery.id} className="rounded-xl bg-gray-50 p-4">
          <a href={delivery.video_url} target="_blank" rel="noreferrer" className="font-semibold text-accent-700 underline">결과물 보기</a>
          <span className="ml-2 text-xs text-gray-600">
            {{ submitted: "검수 대기", revision_requested: "수정 요청함", approved: "승인함", rejected: "반려함" }[delivery.status]}
          </span>
          {delivery.message && <p className="mt-1 whitespace-pre-wrap break-words text-gray-600">{delivery.message}</p>}
          {delivery.status === "submitted" && request.status === "submitted" && (
            <form action={reviewDeliveryAction} className="mt-3 flex flex-wrap gap-2">
              <input type="hidden" name="delivery_id" value={delivery.id} />
              <button name="decision" value="approve" className="rounded-xl bg-accent-600 px-4 py-2 text-xs font-bold text-white hover:bg-accent-700">승인하고 작업비 지급</button>
              <button name="decision" value="revision" className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-bold text-gray-700">수정 요청</button>
            </form>
          )}
        </div>
      ))}
    </div>
  );
}
