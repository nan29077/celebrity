import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/date";
import { getDb } from "@/lib/db";
import { Card, Badge, LinkButton, PageHeader, StatCard, StatusBadge } from "@/components/ui";
import { IconPenLine, IconUsers, IconClock, IconCheckCircle, IconInfo } from "@/components/icons";
import { defaultAiStorySettings } from "@/lib/seed";
import { storyIntakeReady } from "@/lib/ai-story";
import { AiStorySettingsForm } from "@/components/commerce/ai-story-settings-form";

export const dynamic = "force-dynamic";

export default async function AdminAiStoryPage() {
  await requireRole("admin");
  const db = getDb();
  const { api_key, webhook_secret, ...settings } = db.settings.ai_story ?? defaultAiStorySettings();
  const stories = db.ad_campaigns.filter((c) => c.campaign_type === "story_creation");
  const inProgress = stories.filter((c) => ["recruiting", "in_progress", "submitted", "published"].includes(c.status)).length;
  const completed = stories.filter((c) => c.status === "completed").length;
  const configured = storyIntakeReady(db.settings.ai_story);
  const waiting = stories.filter((c) => c.status === "admin_review").length;

  return (
    <div className="space-y-6">
      <PageHeader title="AI스토리 연동 관리" description="AI스토리에서 들어오는 동화 제작 의뢰를 관리합니다." />

      {/* 연동 상태 */}
      <Card className={configured ? "border-green-200 bg-green-50" : "border-accent-100 bg-accent-50"}>
        <p className="flex items-center gap-2 text-sm font-bold text-gray-800">
          {configured
            ? <IconCheckCircle size={16} className="text-green-600" />
            : <IconInfo size={16} className="text-accent-600" />}
          {configured ? "동화 제작 의뢰를 받고 있습니다" : "아직 의뢰를 받지 않습니다"}
        </p>
        <p className="mt-1 pl-6 text-sm text-gray-600">
          {configured
            ? "받은 의뢰는 검수 대기로 등록됩니다. 광고 검수·게시에서 승인하면 크리에이터가 신청할 수 있습니다."
            : "아래에서 연동 사용과 자동 수신을 켜고 Webhook 시크릿을 저장하세요."}
        </p>
        {waiting > 0 && <div className="mt-3 pl-6"><LinkButton href="/admin/campaigns" size="sm">검수 대기 {waiting}건 확인</LinkButton></div>}
      </Card>

      {/* 요약 카드 */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <StatCard label="동화 의뢰" value={stories.length + "건"} accent="pink" />
        <StatCard label="진행 중" value={inProgress + "건"} accent="yellow" />
        <StatCard label="완료" value={completed + "건"} accent="gray" />
      </div>

      {/* 연동 설정 */}
      <AiStorySettingsForm settings={settings} saved={{ api_key: !!api_key, webhook_secret: !!webhook_secret }} />

      <Card>
        <h2 className="mb-1 text-base font-bold">AI스토리 개발자에게 전달할 내용</h2>
        <dl className="mt-3 grid gap-3 text-sm text-gray-700">
          <div><dt className="font-semibold">받는 주소</dt><dd className="break-all"><code>POST /api/webhooks/ai-story</code></dd></div>
          <div><dt className="font-semibold">서명</dt><dd className="break-words">
            <code>x-ai-story-timestamp</code>에 현재 시각(초), <code>x-ai-story-signature</code>에 <code>시각.본문</code>을 Webhook 시크릿으로 HMAC-SHA256 서명한 16진수 값을 넣습니다. 5분이 지난 요청은 거절합니다.
          </dd></div>
          <div><dt className="font-semibold">필수 항목 (JSON)</dt><dd className="break-words"><code>request_id, child_name, child_age, story_theme</code></dd></div>
          <div><dt className="font-semibold">선택 항목</dt><dd className="break-words"><code>title, story_note, art_style, tone, page_count, target_age_range, key_characters, moral_lesson, language, requester_name, child_photo_url, reference_image_urls, voice_file_url, voice_file_name, voice_label, style_requirements</code></dd></div>
        </dl>
      </Card>

      {/* 동화 제작 의뢰 목록 */}
      <div>
        <h2 className="mb-3 text-base font-bold text-gray-900">동화 제작 의뢰 (AI스토리 출처)</h2>
        {stories.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-white py-16 text-center text-sm text-gray-500">
            연동된 동화 제작 의뢰가 없습니다.
          </div>
        ) : (
          <div className="space-y-3">
            {stories.map((c) => {
              const b = c.story_brief;
              return (
                <div key={c.id} className="rounded-2xl border border-gray-200 bg-white p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate font-bold text-gray-900">{c.title}</h3>
                        <Badge tone="purple">AI스토리</Badge>
                        <StatusBadge status={c.status} />
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm text-gray-500">{c.description}</p>
                    </div>
                  </div>
                  {b && (
                    <div className="mt-3 grid gap-x-4 gap-y-1 border-t border-gray-100 pt-3 text-xs text-gray-500 sm:grid-cols-2">
                      <span className="flex items-center gap-1"><IconUsers size={11} /> 주인공: {b.child_name} ({b.child_age}세)</span>
                      <span className="flex items-center gap-1"><IconPenLine size={11} /> 테마: {b.story_theme}</span>
                      <span>그림체: {b.art_style}</span>
                      <span>분량: {b.page_count}p · 대상 {b.target_age_range}</span>
                      <span className="flex items-center gap-1"><IconClock size={11} /> {formatDate(c.created_at)}</span>
                      {b.requester_name && <span>의뢰자: {b.requester_name}</span>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
