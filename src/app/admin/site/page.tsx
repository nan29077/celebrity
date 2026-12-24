import { ThemePicker } from "./theme-picker";
import { ChevronDown, ExternalLink } from "lucide-react";
import { floors } from "@/app/tower-data";
import { requireAdmin } from "@/lib/auth";
import { siteBanners } from "@/lib/site-content";
import { getDb } from "@/lib/db";
import { PageHeader, LinkButton, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { SubmitButton } from "@/components/form";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  updateAnnouncementAction,
  updateTowerAction,
  addBannerAction,
  toggleBannerAction,
  deleteBannerAction,
  updateHowtoBlockAction,
  updateRevenueStatsAction,
} from "@/lib/actions/site-actions";
import {
  IconMegaphone, IconGlobe, IconFilm,
  IconBarChart,
} from "@/components/icons";

const ROLE_OPTIONS = [
  { value: "all",        label: "전체" },
  { value: "creator",    label: "크리에이터" },
  { value: "buyer",      label: "구매자" },
];

const GRADIENT_OPTIONS = [
  { label: "크레비오 로즈 (기본)", value: "linear-gradient(135deg, #ff685d 0%, #ec2763 100%)" },
  { label: "퍼플→핑크", value: "linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)" },
  { label: "로즈→레드",      value: "linear-gradient(135deg, #dc265c 0%, #ef4444 100%)" },
  { label: "블루→사이언",      value: "linear-gradient(135deg, #3b82f6 0%, #06b6d4 100%)" },
  { label: "그린→에메랄드",    value: "linear-gradient(135deg, #10b981 0%, #34d399 100%)" },
  { label: "다크",             value: "linear-gradient(135deg, #1f2937 0%, #374151 100%)" },
];

export default async function SiteManagementPage() {
  await requireAdmin();
  const db = getDb();
  const s = db.settings;
  const banners      = siteBanners(s);
  const howtoBlocks  = s.site_howto_blocks ?? [];
  const revenueStats = s.site_revenue_stats ?? [];

  return (
    <div className="space-y-5 sm:space-y-7">
      <PageHeader title="사이트 관리" description="메인 빌딩의 테마와 각 층의 소개를 관리합니다."
        action={<LinkButton href="/" variant="outline">메인 보기 <ExternalLink size={15} /></LinkButton>} />

      <Card>
        <form action={updateTowerAction} className="space-y-6 text-gray-900">
          <ThemePicker key={s.tower?.theme} initial={s.tower?.theme} />
          <div className="site-floors">
            <h2 className="text-lg font-bold">층별 소개</h2>
            <p className="mb-3 text-sm text-gray-600">층을 열어 제목과 내용을 바꿀 수 있습니다. 비워 두고 저장하면 기본 문구로 돌아갑니다.</p>
            {floors.map((floor, i) => {
              const intro = s.tower?.introductions[floor.image] ?? floor;
              return (
                <details key={floor.image}>
                  <summary>
                    <b>{floors.length - i}F</b>{floor.name}<span>{intro.title}</span><ChevronDown size={18} />
                  </summary>
                  <div className="mb-5 space-y-3">
                    <Field label="제목"><Input maxLength={48} name={floor.image + "-title"} defaultValue={intro.title} /></Field>
                    <Field label="소개"><Textarea maxLength={240} name={floor.image + "-text"} rows={3} defaultValue={intro.text} /></Field>
                  </div>
                </details>
              );
            })}
          </div>
          <SubmitButton>빌딩 설정 저장</SubmitButton>
        </form>
      </Card>

      {/* ── 공지사항 ── */}
      <section>
        <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-gray-900">
          <IconMegaphone size={16} className="text-accent-600" />
          공지사항 배너
        </h2>
        <Card>
          <form action={updateAnnouncementAction} className="space-y-3">
            <Field label="공지사항 문구 (비어있으면 숨김)">
              <Textarea
                name="announcement"
                defaultValue={s.site_announcement ?? ""}
                placeholder="예: 🎉 베타 서비스 시작! 지금 가입하면 첫 달 구독료 무료!"
                rows={2}
              />
            </Field>
            <SubmitButton size="sm">저장</SubmitButton>
          </form>
          {s.site_announcement && (
            <div className="mt-4 rounded-xl bg-accent-600/10 px-4 py-3 text-sm text-accent-600">
              <strong>현재 표시 중:</strong> {s.site_announcement}
            </div>
          )}
        </Card>
      </section>

      {/* ── 배너 관리 ── */}
      <section>
        <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-gray-900">
          <IconGlobe size={16} className="text-brand-pink" />
          메인 배너 관리
        </h2>
        <p className="-mt-2 mb-4 text-sm text-gray-500">켜 둔 배너는 메인의 빌딩 아래에 순서대로 보입니다.</p>

        {/* 기존 배너 목록 */}
        {banners.length > 0 && (
          <div className="mb-4 space-y-3">
            {banners.map((b, idx) => (
              <div
                key={b.id}
                className="grid grid-cols-[auto_1fr] items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 sm:grid-cols-[auto_1fr_auto]"
              >
                <div
                  className="h-10 w-10 shrink-0 rounded-xl"
                  style={{ background: b.gradient }}
                />
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-gray-900 truncate">
                    {b.title}
                  </div>
                  <div className="text-xs text-gray-500 truncate">{b.subtitle}</div>
                  <div className="text-xs text-gray-500">CTA: {b.cta_label} → {b.cta_href}</div>
                </div>
                <div className="col-span-2 flex flex-wrap items-center justify-end gap-2 sm:col-span-1">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    b.is_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                  }`}>
                    {b.is_active ? "활성" : "비활성"}
                  </span>
                  <form action={toggleBannerAction}>
                    <input type="hidden" name="id" value={b.id} />
                    <SubmitButton size="sm" variant="outline">
                      {b.is_active ? "숨기기" : "표시"}
                    </SubmitButton>
                  </form>
                  <ConfirmDialog action={deleteBannerAction} fields={{ id: b.id }} label="삭제" title="배너 삭제" className="min-h-10 px-3 py-1"
                    description={`"${b.title}" 배너를 삭제합니다. 잠시 내리려면 숨기기를 이용하세요.`} />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 배너 추가 */}
        <Card>
          <h3 className="mb-4 text-sm font-bold text-gray-700">+ 배너 추가</h3>
          <form action={addBannerAction} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="제목" required>
                <Input name="title" placeholder="숏폼 영상으로 부업 시작하기" required />
              </Field>
              <Field label="부제목">
                <Input name="subtitle" placeholder="한 줄 설명" />
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="CTA 버튼 텍스트">
                <Input name="cta_label" placeholder="지금 시작하기" />
              </Field>
              <Field label="CTA 링크">
                <Input name="cta_href" placeholder="/signup" />
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="배경 그라디언트">
                <Select  name="gradient" >
                  {GRADIENT_OPTIONS.map((g) => (
                    <option key={g.value} value={g.value}>{g.label}</option>
                  ))}
                </Select>
              </Field>
              <Field label="활성화">
                <label className="flex items-center gap-2 pt-2 text-sm">
                  <input type="checkbox" name="is_active" defaultChecked className="h-4 w-4 rounded" />
                  즉시 표시
                </label>
              </Field>
            </div>
            <SubmitButton size="sm">배너 추가</SubmitButton>
          </form>
        </Card>
      </section>

      {/* ── 이용 방법 ── */}
      <section>
        <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-gray-900">
          <IconFilm size={16} className="text-blue-500" />
          이용 방법 블록 편집
        </h2>
        <p className="-mt-2 mb-4 text-sm text-gray-500">이용 가이드의 크리에이터·구매자 안내 위에 순서대로 보입니다. 제목을 비우면 숨깁니다.</p>
        <Card>
          <form action={updateHowtoBlockAction} className="space-y-5">
            {howtoBlocks.map((b, i) => (
              <div key={i} className="rounded-xl border border-gray-100 p-4">
                <div className="mb-3 text-xs font-bold text-gray-500 uppercase tracking-wide">블록 {i + 1}</div>
                <div className="grid gap-3 sm:grid-cols-4">
                  <Field label="단계(숫자)">
                    <Input
                      type="number"
                      name={`blocks[${i}][step]`}
                      defaultValue={b.step}
                      min={1}
                    />
                  </Field>
                  <Field label="대상">
                    {/* 저장하면 React가 폼을 처음 값으로 되돌린다. key를 바꿔 저장한 값으로 다시 그린다. */}
                    <Select key={b.role} name={`blocks[${i}][role]`} defaultValue={b.role}>
                      {ROLE_OPTIONS.map((r) => (
                        <option key={r.value} value={r.value}>{r.label}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="제목" className="sm:col-span-2">
                    <Input name={`blocks[${i}][title]`} defaultValue={b.title} />
                  </Field>
                </div>
                <Field label="설명">
                  <Textarea
                    name={`blocks[${i}][description]`}
                    defaultValue={b.description}
                    rows={2}
                  />
                </Field>
              </div>
            ))}
            <SubmitButton size="sm">이용 방법 저장</SubmitButton>
          </form>
        </Card>
      </section>

      {/* ── 수익 현황 ── */}
      <section>
        <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-gray-900">
          <IconBarChart size={16} className="text-green-600" />
          수익 현황 통계 편집
        </h2>
        <Card>
          <form action={updateRevenueStatsAction} className="space-y-3">
            <div className="grid gap-3 md:grid-cols-2">
              {revenueStats.map((st, i) => (
                <div key={st.key} className="rounded-xl border border-gray-100 p-3 space-y-2">
                  <div className="text-xs font-bold text-gray-500">{st.label}</div>
                  <input type="hidden" name={`stats[${i}][key]`} value={st.key} />
                  <div className="grid grid-cols-2 gap-2 xl:grid-cols-[1.5fr_1fr_1fr]">
                    <Field label="항목명" className="col-span-2 xl:col-span-1">
                      <Input name={`stats[${i}][label]`} defaultValue={st.label} className="text-xs" />
                    </Field>
                    <Field label="값">
                      <Input name={`stats[${i}][value]`} defaultValue={st.value} className="text-xs" />
                    </Field>
                    <Field label="단위">
                      <Input name={`stats[${i}][suffix]`} defaultValue={st.suffix} className="text-xs" />
                    </Field>
                  </div>
                </div>
              ))}
            </div>
            <label className="flex items-start gap-2 text-sm text-gray-700">
              <input type="checkbox" name="site_stats_public" defaultChecked={!!s.site_stats_public} className="mt-0.5 h-5 w-5 shrink-0 accent-accent-600" />
              <span>메인에 공개하기<span className="block text-xs text-gray-500">처음 들어 있는 값은 예시입니다. 사실과 다른 실적은 과장 광고가 될 수 있으니 실제 수치로 바꾼 뒤 켜 주세요.</span></span>
            </label>
            <SubmitButton size="sm">수익 통계 저장</SubmitButton>
          </form>
        </Card>
      </section>
    </div>
  );
}
