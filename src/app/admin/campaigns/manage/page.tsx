import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { PageHeader, LinkButton } from "@/components/ui";
import { nameOf } from "@/lib/queries";
import { ManagedCampaignsUI } from "@/components/campaigns/campaign-management";
import type { ManagedCampaignRow } from "@/components/campaigns/campaign-management";

export const dynamic = "force-dynamic";

export default async function ManagedCampaignsPage() {
  const user = await requireAdmin();
  const db = getDb();

  const campaigns = [...db.ad_campaigns]
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));

  const allDMs = db.campaign_direct_messages ?? [];

  const rows: ManagedCampaignRow[] = campaigns.map((campaign) => {
    const participations = (db.campaign_participations ?? []).filter(
      (p) => p.campaign_id === campaign.id
    );

    return {
      campaign,
      participations: participations.map((p) => ({
        participation: p,
        creatorName: nameOf(db, p.creator_id),
        directMessages: allDMs.filter((m) => m.participation_id === p.id),
      })),
    };
  });

  return (
    <div>
      <PageHeader
        title="참여자·결과물 검수"
        description="전체 캠페인에서 참여자를 선발하고 제출물과 메시지를 확인하세요."
        action={<LinkButton href="/admin/campaigns/new">광고 등록</LinkButton>}
      />
      <ManagedCampaignsUI
        rows={rows}
        adminId={user.id}
        adminName={user.name}
      />
    </div>
  );
}
