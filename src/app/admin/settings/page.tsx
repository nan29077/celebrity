import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { Card, PageHeader, Field, Input, Label } from "@/components/ui";
import { SubmitButton } from "@/components/form";
import { ROLE_LABELS, type Role } from "@/lib/schema";
import {
  updateFeesAction,
  updatePartnerPolicyAction,
  updateVideoPricingAction,
  updateVideoSaleAction,
  updateDistributionAction,
  updateReferralSystemAction,
  updateMemberVideoSalePriceTiersAction,
} from "@/lib/actions/admin-actions";
import { partnerFee, partnerReward } from "@/lib/partner";
import { minPayout } from "@/lib/payout";
import { IconUsers, IconZap, IconCheckCircle } from "@/components/icons";

export default async function AdminSettingsPage() {
  await requireAdmin();
  const db = getDb();
  const s = db.settings;
  const roles: Role[] = ["creator"];

  return (
    <div className="space-y-6">
      <PageHeader title="정책 설정" description="구독료, 추천 수당, 단가, 수수료를 관리합니다. (모든 금액은 원 단위)" />

      {/* 추천인 제도 + 유료 부업 통합 설정 */}
      <Card>
        <div className="mb-5 grid grid-cols-[auto_1fr] items-start gap-3 sm:flex sm:items-center">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-50">
            <IconUsers size={18} className="text-accent-700" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900">추천인 제도 설정</h2>
            <p className="text-sm text-gray-500">
              추천인 제도 및 유료 부업 활성화 여부와 수당 금액을 설정합니다.
            </p>
          </div>
          {s.referral_system_enabled ? (
            <span className="col-start-2 w-fit shrink-0 whitespace-nowrap sm:ml-auto flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1 text-xs font-bold text-green-700">
              <IconCheckCircle size={12} />
              사용 중
            </span>
          ) : (
            <span className="col-start-2 w-fit shrink-0 whitespace-nowrap sm:ml-auto rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-500">
              비활성
            </span>
          )}
        </div>

        <form action={updateReferralSystemAction} className="space-y-4">
          <div className="rounded-xl border border-gray-200 p-4 space-y-4">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                name="referral_system_enabled"
                defaultChecked={s.referral_system_enabled}
                className="mt-0.5 h-5 w-5 shrink-0 rounded accent-accent-600"
              />
              <div>
                <div className="font-semibold text-gray-800">추천인 제도 사용</div>
                <div className="mt-0.5 text-sm text-gray-500">
                  크리에이터 대시보드에 추천 링크가 표시되고, 신규 회원이 추천 코드로 가입하면 추천 관계가 등록됩니다.
                </div>
              </div>
            </label>
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                name="is_paid_model"
                defaultChecked={s.is_paid_model}
                className="mt-0.5 h-5 w-5 shrink-0 rounded accent-accent-600"
              />
              <div>
                <div className="font-semibold text-gray-800">유료 부업 활성화</div>
                <div className="mt-0.5 text-sm text-gray-500">
                  신규 회원이 추천 코드로 가입하면 추천인에게 역할별 고정 수당을 즉시 지급합니다. 수당 금액은 아래 역할별 설정에서 변경하세요.
                </div>
              </div>
            </label>
          </div>
          <div className="flex items-center gap-3">
            <SubmitButton>저장</SubmitButton>
            {s.referral_system_enabled && (
              <div className="flex items-center gap-1.5 text-sm text-green-700">
                <IconZap size={14} />
                현재 추천인 관계 {db.referral_relations.filter((r) => r.referral_type === "signup").length}건
              </div>
            )}
          </div>
        </form>
      </Card>

      <Card>
        <h2 className="text-lg font-bold text-gray-900">파트너 멤버십과 출금</h2>
        <p className="mt-1 mb-4 text-sm text-gray-500">바꾼 금액은 저장한 뒤의 결제와 신청부터 적용됩니다.</p>
        <form action={updatePartnerPolicyAction} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="파트너 멤버십 금액(원)" hint="1회 결제, 부가세 포함">
              <Input type="number" inputMode="numeric" name="partner_fee" defaultValue={partnerFee(s)} min={1000} required />
            </Field>
            <Field label="파트너 추천 수당(원)" hint="추천한 회원이 멤버십을 결제하면 적립. 0이면 적립하지 않습니다.">
              <Input type="number" inputMode="numeric" name="partner_referral_reward" defaultValue={partnerReward(s)} min={0} required />
            </Field>
            <Field label="최소 출금 금액(원)">
              <Input type="number" inputMode="numeric" name="min_payout_amount" defaultValue={minPayout(s)} min={1000} required />
            </Field>
          </div>
          <SubmitButton>저장</SubmitButton>
        </form>
      </Card>

      {/* 크리에이터 가입비 · 구독료 · 추천 수당 */}
      <Card>
        <h2 className="text-lg font-bold text-gray-900">크리에이터 가입비 · 구독료 · 추천 수당</h2>
        <p className="mt-1 mb-4 text-sm text-gray-500">크리에이터 가입비, 구독료, 추천인 고정 수당을 설정합니다.</p>
        <form action={updateFeesAction} className="space-y-5">
          {roles.map((role) => {
            const f = s.fees[role];
            return (
              <div key={role} className="rounded-xl border border-gray-200 p-4">
                <div className="mb-3 font-semibold text-gray-800">{ROLE_LABELS[role]}</div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {role === "creator" && (
                    <>
                      <label className="flex items-center gap-2 text-sm text-gray-600">
                        <input type="checkbox" name={`${role}_signup_enabled`} defaultChecked={f.signup_fee_enabled} className="h-5 w-5 shrink-0 accent-accent-600" />
                        가입비 사용
                      </label>
                      <Field label="가입비 금액(원)">
                        <Input type="number" inputMode="decimal" name={`${role}_signup_amount`} defaultValue={f.signup_fee_amount} min={0} />
                      </Field>
                    </>
                  )}
                  <Field label="추천 수당(원)" hint="이 역할로 가입 시 추천인에게 지급">
                    <Input type="number" inputMode="decimal" name={`${role}_referral_amount`} defaultValue={f.referral_reward_amount} min={0} />
                  </Field>
                  {role === "creator" && (
                    <>
                      <label className="flex items-center gap-2 text-sm text-gray-600">
                        <input type="checkbox" name={`${role}_sub_enabled`} defaultChecked={f.subscription_enabled} className="h-5 w-5 shrink-0 accent-accent-600" />
                        월 구독료 사용
                      </label>
                      <Field label="월 구독료(원)">
                        <Input type="number" inputMode="decimal" name={`${role}_sub_amount`} defaultValue={f.subscription_amount} min={0} />
                      </Field>
                    </>
                  )}
                </div>
              </div>
            );
          })}
          <SubmitButton>저장</SubmitButton>
        </form>
      </Card>

      {/* 영상 제작 단가 */}
      <Card>
        <h2 className="text-lg font-bold text-gray-900">영상 제작 단가</h2>
        <p className="mt-1 mb-4 text-sm text-gray-500">
          영상 길이 구간별로 <strong>캠페인 집행 단가</strong>(브랜드 포인트에서 차감)와 <strong>크리에이터 제작 단가</strong>(완료 시 크리에이터에게 적립)를 설정합니다.
          브랜드가 광고 의뢰 시 청구 단가가 차감되고, 캠페인 참여 크리에이터에게는 제작 단가가 건당 예상 수익으로 표시·적립되며, 차액은 회사 수익이 됩니다.
        </p>
        <form action={updateVideoPricingAction} className="mt-4 space-y-3">
          <div className="hidden sm:grid sm:grid-cols-[120px_1fr_1fr_1fr] gap-3 px-1 text-xs font-semibold text-gray-500">
            <span>구간</span><span>캠페인 집행 단가(원)</span><span>크리에이터 제작 단가(원)</span><span>회사 수익(건당)</span>
          </div>
          {s.video_pricing_tiers.map((t) => (
            <div key={t.key} className="grid items-end gap-3 sm:grid-cols-[120px_1fr_1fr_1fr] rounded-xl border border-gray-200 p-3 sm:border-0 sm:p-1">
              <Label>{t.label}{t.max_seconds === null ? " (기준가)" : ""}</Label>
              <Field label="캠페인 집행 단가">
                <Input type="number" inputMode="decimal" name={`tier_${t.key}_charge`} defaultValue={t.advertiser_charge ?? 0} min={0} />
              </Field>
              <Field label="크리에이터 제작 단가">
                <Input type="number" inputMode="decimal" name={`tier_${t.key}`} defaultValue={t.amount} min={0} />
              </Field>
              <div className="text-sm font-semibold text-green-600 pb-2">
                <span className="sm:hidden">건당 회사 수익 </span>
                {((t.advertiser_charge ?? 0) - t.amount).toLocaleString()}원
              </div>
            </div>
          ))}
          <SubmitButton>저장</SubmitButton>
        </form>
      </Card>

      {/* 영상 판매 수수료 */}
      <Card>
        <h2 className="text-lg font-bold text-gray-900">영상 판매와 맞춤 의뢰 수수료</h2>
        <form action={updateVideoSaleAction} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="플랫폼 수수료율(%)" hint="판매자 정산율 = 100% - 수수료율">
              <Input type="number" inputMode="decimal" name="platform_fee_rate" defaultValue={s.video_sale_platform_fee_rate} min={0} max={100} />
            </Field>
            <Field label="맞춤 의뢰 수수료율(%)" hint="구매자가 예치한 금액에서 뺍니다. 저장한 뒤 작업자를 선정하는 의뢰부터 적용됩니다.">
              <Input type="number" inputMode="decimal" name="custom_request_fee_rate" defaultValue={s.custom_request_fee_rate ?? 0} min={0} max={100} />
            </Field>
            <div className="flex items-end">
              <label className="flex items-center gap-2 text-sm text-gray-600">
                <input type="checkbox" name="video_auto_approve" defaultChecked={s.video_auto_approve} className="h-5 w-5 shrink-0 accent-accent-600" />
                영상 등록 시 자동 판매 (체크 해제 시 관리자 승인 대기)
              </label>
            </div>
          </div>
          <SubmitButton>저장</SubmitButton>
        </form>
      </Card>

      {/* 숏폼 배포 단가 */}
      <Card>
        <h2 className="text-lg font-bold text-gray-900">숏폼 배포 단가 (1건 기준)</h2>
        <form action={updateDistributionAction} className="mt-4 space-y-3">
          <div className="hidden sm:grid sm:grid-cols-4 gap-3 px-1 text-xs font-semibold text-gray-500">
            <span>플랫폼</span><span>CREATOR 지급액(원)</span><span>캠페인 집행액(원)</span><span>회사 수익(건당)</span>
          </div>
          {s.distribution_rates.map((r) => (
            <div key={r.platform} className="grid items-end gap-3 sm:grid-cols-4 rounded-xl border border-gray-200 p-3 sm:border-0 sm:p-1">
              <Label>{r.label}</Label>
              <Field label="CREATOR 지급액(원)">
                <Input type="number" inputMode="decimal" name={`${r.platform}_payout`} defaultValue={r.creator_payout} min={0} />
              </Field>
              <Field label="캠페인 집행액(원)">
                <Input type="number" inputMode="decimal" name={`${r.platform}_charge`} defaultValue={r.advertiser_charge} min={0} />
              </Field>
              <div className="text-sm font-semibold text-green-600 pb-2">
                <span className="sm:hidden">건당 회사 수익 </span>
                {(r.advertiser_charge - r.creator_payout).toLocaleString()}원
              </div>
            </div>
          ))}
          <div className="grid items-end gap-3 sm:grid-cols-4 rounded-xl border border-gray-200 p-3 sm:border-0 sm:p-1">
            <Label>영상 제작 포함 시 추가 제작비</Label>
            <Field label="크리에이터 지급액 (원)">
              <Input type="number" inputMode="decimal" name="extra_creation_creator_payout" defaultValue={s.extra_creation_creator_payout} min={0} />
            </Field>
            <Field label="캠페인 집행액 (원)">
              <Input type="number" inputMode="decimal" name="extra_creation_advertiser_charge" defaultValue={s.extra_creation_advertiser_charge} min={0} />
            </Field>
            <div className="text-sm font-semibold text-green-600 pb-2">
              <span className="sm:hidden">건당 회사 수익 </span>
              {(s.extra_creation_advertiser_charge - s.extra_creation_creator_payout).toLocaleString()}원
            </div>
          </div>
          <SubmitButton>저장</SubmitButton>
        </form>
      </Card>

      {/* 회원 영상판매 가격 구간 (셀러 스튜디오) */}
      <Card>
        <h2 className="text-lg font-bold text-gray-900">회원 영상판매 가격 (셀러 스튜디오 연동용)</h2>
        <p className="mt-1 mb-4 text-sm text-gray-500">
          외부 셀러 스튜디오를 연결했을 때 쓰는 가격입니다. 크레비오 마켓의 독점 영상은 크리에이터가 정한 가격으로 팔립니다.
        </p>
        <form action={updateMemberVideoSalePriceTiersAction} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(s.member_video_sale_price_tiers ?? []).map((t) => (
              <div key={t.key} className="rounded-xl border border-gray-200 p-3 space-y-3">
                <div className="text-sm font-semibold text-gray-800">{t.label} <span className="text-xs font-normal text-gray-500">{t.max_seconds ? `${t.max_seconds}초 이하` : "90초 초과"}</span></div>
                <Field label="셀러 스튜디오 회원 판매가격">
                  <div className="relative">
                    <Input type="number" inputMode="decimal" aria-label={`${t.label} 결제 단가`} name={`tier_${t.key}_price`} defaultValue={t.price} min={0} step={100} />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500 pointer-events-none">원</span>
                  </div>
                </Field>
                <Field label="크리에이터 제작 단가">
                  <div className="relative">
                    <Input type="number" inputMode="decimal" aria-label={`${t.label} 크리에이터 지급액`} name={`tier_${t.key}_creator`} defaultValue={t.creator_payout ?? 0} min={0} step={100} />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500 pointer-events-none">원</span>
                  </div>
                </Field>
                <div className="text-xs font-semibold text-green-700">회사 수익: {((t.price ?? 0) - (t.creator_payout ?? 0)).toLocaleString()}원</div>
              </div>
            ))}
          </div>
          <div className="rounded-xl bg-accent-50 border border-accent-500/30 p-3 text-xs text-accent-700">
            💡 영상 길이에 따라 자동으로 해당 구간 가격이 적용됩니다. 셀러 스튜디오 회원에게는 판매가격이 청구되고, 크리에이터에게는 제작 단가가 적립되며 차액은 회사 수익이 됩니다.
          </div>
          <SubmitButton>저장</SubmitButton>
        </form>
      </Card>
    </div>
  );
}
