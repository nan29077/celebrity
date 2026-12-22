import Link from "next/link";
import { Guide, Intro, Start, Steps, NextGuide, Comparison, Section } from "@/components/guide";

export const metadata = {
  title: "숏폼 배포 수익",
  description: "YouTube Shorts·Instagram Reels·TikTok·Facebook Reels에 광고 숏폼을 배포하고 건당 고정 수익을 받으세요.",
};

const PLATFORMS = [
  {
    name: "YouTube Shorts",
    tips: ["채널 구독자 제한 없음", "영상 60초 이하", "유튜브 계정 필요"],
  },
  {
    name: "Instagram Reels",
    tips: ["팔로워 수 무관", "영상 90초 이하", "인스타그램 계정 필요"],
  },
  {
    name: "TikTok",
    tips: ["팔로워 수 무관", "영상 180초 이하", "틱톡 계정 필요"],
  },
  {
    name: "Facebook Reels",
    tips: ["팔로워 수 무관", "영상 60초 이하", "Facebook 계정 필요"],
  },
];

const STEPS = [
  { n: "01", title: "소셜 채널 연결", desc: "셀러브리티 대시보드에서 YouTube·Instagram·TikTok·Facebook 채널 URL을 등록하고 간단한 인증을 완료합니다." },
  { n: "02", title: "캠페인 참여 신청", desc: "참여하고 싶은 광고 캠페인을 선택해 신청합니다. 카테고리·플랫폼·단가를 확인하고 결정하세요." },
  { n: "03", title: "영상 다운로드 & 업로드", desc: "승인된 광고 영상을 다운로드해 본인 채널에 업로드합니다. 업로드 URL을 제출하면 완료입니다." },
  { n: "04", title: "수익 자동 적립", desc: "검증이 완료되면 건당 고정 단가가 지갑에 즉시 적립됩니다. 출금은 언제든 신청 가능합니다." },
];

const INCOME_TABLE = [
  { platform: "YouTube Shorts", unit: "1회 배포", min: "2,000", max: "8,000", note: "채널 규모에 따라 상이" },
  { platform: "Instagram Reels", unit: "1회 배포", min: "2,000", max: "8,000", note: "릴스 커버리지 기준" },
  { platform: "TikTok", unit: "1회 배포", min: "2,000", max: "6,000", note: "국내 계정 기준" },
  { platform: "Facebook Reels", unit: "1회 배포", min: "2,000", max: "7,000", note: "메타 플랫폼 기준" },
  { platform: "4개 동시 배포", unit: "1세트", min: "8,000", max: "29,000", note: "세트 할인 적용" },
];

export default function RevenuePage() {
  return (
    <Guide path="/revenue/distribution">
      <Intro floor={4} title="내 채널에서 만나는" accent="브랜드 캠페인"
        description="채널에 맞는 캠페인을 고르고 숏폼을 게시해 보세요. 게시물 링크를 제출하면 대시보드에서 검수 결과를 확인할 수 있어요.">
        <Start href="/creator/campaigns">캠페인 찾기</Start><a href="#platforms">참여 채널 보기</a>
      </Intro>
      <Steps title="캠페인 참여 방법" steps={STEPS} />
      <Section title="참여할 수 있는 채널" id="platforms">
        <div className="guide-grid pair">
          {PLATFORMS.map(p => <article key={p.name}><small>{p.tips[2]}</small><h3>{p.name}</h3><p>{p.tips.slice(0,2).join(" · ")}</p></article>)}
        </div>
      </Section>
      <Section title="채널별 배포 단가 예시" hint="실제 금액과 게시 조건은 참여할 캠페인에서 확인하세요.">
        <Comparison labels={["채널", "단위", "배포 금액", "참고"]}
          rows={INCOME_TABLE.map(p => [p.platform, p.unit, p.min + " ~ " + p.max + "원", p.note])} />
      </Section>
      <NextGuide title="다른 활동도 알아보세요">
        <Link className="guide-btn" href="/revenue/ai-video">AI 영상 제작</Link><Link href="/revenue/referral">친구 초대</Link>
      </NextGuide>
    </Guide>
  );
}
