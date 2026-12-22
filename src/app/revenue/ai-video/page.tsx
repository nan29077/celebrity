import Link from "next/link";
import { Guide, Intro, Start, Steps, NextGuide, Comparison, Section } from "@/components/guide";

export const metadata = {
  title: "AI 영상 제작 수익",
  description: "AI 도구로 숏폼 광고 영상을 제작하고 운영팀에게 직접 납품해 수익을 만드세요.",
};

const STEPS = [
  {
    n: "01",
    title: "브리프 확인",
    desc: "운영팀이 등록한 캠페인 브리프(제품명·톤·길이)를 확인합니다. 별도 미팅 없이 플랫폼에서 바로 확인 가능합니다.",
  },
  {
    n: "02",
    title: "AI 영상 제작",
    desc: "Gemini, Veo, Pika 등의 AI 툴로 15~60초 숏폼 영상을 제작합니다. 촬영 장비나 편집 경험이 없어도 됩니다.",
  },
  {
    n: "03",
    title: "영상 업로드·납품",
    desc: "완성된 영상을 플랫폼에 업로드하고 운영팀에게 납품합니다. 운영팀이 승인하면 수익이 즉시 적립됩니다.",
  },
  {
    n: "04",
    title: "수익 출금",
    desc: "지갑에 쌓인 수익을 언제든 출금 신청할 수 있습니다. 정산 처리는 평균 1~3 영업일 내에 완료됩니다.",
  },
];

const TOOLS = [
  { name: "Google Veo 3", desc: "텍스트 → 고품질 영상 생성", tag: "영상 생성 AI" },
  { name: "Gemini 1.5 Pro", desc: "스크립트·카피 자동 작성", tag: "텍스트 AI" },
  { name: "Pika Labs", desc: "이미지/영상 모션 생성", tag: "모션 AI" },
  { name: "CapCut AI", desc: "자동 자막·편집·효과", tag: "편집 AI" },
  { name: "Adobe Firefly", desc: "AI 기반 이미지·그래픽", tag: "이미지 AI" },
  { name: "ElevenLabs", desc: "AI 보이스오버 생성", tag: "음성 AI" },
];

const INCOME_TABLE = [
  { type: "15초 이하", min: "15,000", max: "30,000", note: "짧은 홍보 영상" },
  { type: "30초 이하", min: "25,000", max: "50,000", note: "배포용 표준" },
  { type: "60초 이하", min: "40,000", max: "80,000", note: "브랜드 스토리" },
  { type: "직접 협의", min: "80,000", max: "-", note: "특수 포맷" },
];

export default function RevenuePage() {
  return (
    <Guide path="/revenue/ai-video">
      <Intro floor={5} title="아이디어 한 줄로" accent="숏폼 한 편을 만들어요"
        description="제품의 특징과 브랜드가 원하는 분위기를 살펴보세요. 기획부터 편집, 검수까지 영상 제작 과정을 안내해요.">
        <Start href="/creator/campaigns">캠페인 찾기</Start><a href="#process">제작 순서 보기</a>
      </Intro>
      <Steps id="process" title="영상 제작부터 정산까지" steps={STEPS} />
      <Section title="제작 단계별 도구">
        <div className="guide-grid">
          {TOOLS.map(t => <article key={t.name}><small>{t.tag}</small><h3>{t.name}</h3><p>{t.desc}</p></article>)}
        </div>
      </Section>
      <Section title="영상 길이별 제작비 예시" hint="실제 지급액은 캠페인의 제작 조건과 검수 결과에 따라 달라요.">
        <Comparison labels={["영상 길이", "최소 금액", "최대 금액", "참고"]}
          rows={INCOME_TABLE.map(v => [v.type, v.min + "원", v.max === "-" ? "협의" : v.max + "원", v.note])} />
      </Section>
      <NextGuide title="영상이 완성됐다면">
        <Link href="/revenue/distribution" className="guide-btn">숏폼 배포 알아보기</Link>
        <Link href="/revenue/referral">친구 초대</Link>
      </NextGuide>
    </Guide>
  );
}
