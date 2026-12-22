import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { PageHeader, LinkButton } from "@/components/ui";
import { NewCampaignForm } from "@/components/forms/new-campaign-form";

export const dynamic = "force-dynamic";

export default async function NewCampaignPage() {
  const user = await requireAdmin();
  const db = getDb();
  const pw = db.point_wallets.find((p) => p.advertiser_id === user.id);
  const rates = db.settings.distribution_rates.map((r) => ({
    platform: r.platform,
    advertiser_charge: r.advertiser_charge,
  }));
  const categories = db.categories
    .filter((c) => c.is_active)
    .map((c) => ({ id: c.id, name: c.name, platform: c.platform }));

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="광고 등록" description={"보유 예산 " + (pw?.point_balance ?? 0).toLocaleString("ko-KR") + "P · " +
          (pw?.point_balance ? "등록 후 광고 검수·게시에서 공개하세요." : "등록 전에 광고 예산을 먼저 충전하세요.")}
        action={<LinkButton href="/admin/campaigns/budget" variant="outline">예산 충전</LinkButton>} />
      <NewCampaignForm
        rates={rates}
        extraCreationFee={db.settings.extra_creation_advertiser_charge}
        categories={categories}
        balance={pw?.point_balance ?? 0}
        videoPricingTiers={(db.settings.video_pricing_tiers ?? []).map((t) => ({
          key: t.key,
          label: t.label,
          advertiser_charge: t.advertiser_charge ?? 0,
          amount: t.amount,
          max_seconds: t.max_seconds,
        }))}
      />
    </div>
  );
}
