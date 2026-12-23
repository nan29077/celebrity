import { requirePartner } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { requestForCreator } from "@/lib/custom-requests";
import { PageHeader } from "@/components/ui";
import { CreatorRequestsUI } from "@/components/requests/creator-requests-ui";

export const dynamic = "force-dynamic";

export default async function CreatorRequestsPage(props: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await props.searchParams;
  const user = await requirePartner();
  const db = getDb();

  const fee = db.settings.custom_request_fee_rate ?? 0;

  const openRequests = db.custom_video_requests.filter(
    (r) =>
      r.status === "open" &&
      r.buyer_id !== user.id &&
      (r.is_public || r.designated_creator_id === user.id) &&
      !db.custom_video_applications.some((a) => a.request_id === r.id && a.creator_id === user.id)
  );

  const myWork = db.custom_video_requests.filter((r) => r.assigned_creator_id === user.id);
  const applied = db.custom_video_requests.filter((r) =>
    r.assigned_creator_id !== user.id && db.custom_video_applications.some((a) => a.request_id === r.id && a.creator_id === user.id));
  const myApplied = db.custom_video_applications.filter((a) => a.creator_id === user.id);

  const visible = (r: (typeof openRequests)[number]) => requestForCreator(db, r, user.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="제작 의뢰"
        description={`공개 의뢰에 참여하고, 내 작업 결과물을 제출하세요.${fee ? ` 구매자 맞춤 의뢰는 정산할 때 플랫폼 수수료 ${fee}%를 뺍니다.` : ""}`}
      />
      <CreatorRequestsUI
        openRequests={openRequests.map(visible)}
        myWork={myWork.map(visible)}
        applied={applied.map(visible)}
        myApplied={myApplied}
        userId={user.id}
        initialTab={tab}
      />
    </div>
  );
}
