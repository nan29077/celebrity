import { acceptApplicationAction, reviewDeliveryAction } from "@/lib/actions/request-actions";
import { formatKRW } from "@/lib/money";
import { nameOf } from "@/lib/queries";
import type { CustomVideoRequest, Database } from "@/lib/schema";
import { SubmitButton } from "@/components/form";
import { ReasonDialog } from "@/components/reason-dialog";

/** 의뢰자가 보는 신청자 목록과 결과물 검수 */
export function RequestProgress({ db, request }: { db: Database; request: CustomVideoRequest }) {
  const applications = db.custom_video_applications.filter((a) => a.request_id === request.id && a.status === "applied");
  const deliveries = db.custom_video_deliveries.filter((d) => d.request_id === request.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <div className="mt-4 space-y-3 border-t border-gray-100 pt-4 text-sm">
      {request.status === "open" && applications.length === 0 && <p className="text-gray-600">크리에이터에게 공개되었습니다. 신청을 기다리고 있어요.</p>}
      {request.status === "open" && applications.map((app) => (
        <form key={app.id} action={acceptApplicationAction} className="flex flex-col gap-3 rounded-xl bg-gray-50 p-4 sm:items-start">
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
          {delivery.review_note && <p className="mt-2 whitespace-pre-wrap break-words rounded-lg bg-white px-3 py-2 text-gray-700">수정 요청 내용: {delivery.review_note}</p>}
          {delivery.status === "submitted" && request.status === "submitted" && (
            <div className="mt-3 flex flex-wrap gap-2">
              <form action={reviewDeliveryAction} className="max-sm:w-full">
                <input type="hidden" name="delivery_id" value={delivery.id} />
                <input type="hidden" name="decision" value="approve" />
                <SubmitButton className="min-h-11 text-sm max-sm:w-full">승인하고 작업비 지급</SubmitButton>
              </form>
              <ReasonDialog action={reviewDeliveryAction} fields={{ delivery_id: delivery.id, decision: "revision" }} label="수정 요청" title="수정할 내용"
                placeholder="예: 로고를 처음 3초 안에 보이게 해 주세요." confirm="수정 요청 보내기" className="border-gray-300 text-gray-700 hover:bg-gray-50 max-sm:w-full" />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
