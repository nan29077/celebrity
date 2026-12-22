import Link from "next/link";
import { Guide, Intro, Start, Steps, NextGuide, Comparison, Section } from "@/components/guide";

export const metadata = {
  title: "유튜브 쇼츠 커머스 수익",
  description: "내 유튜브 채널을 운영하며 숏폼에 상품을 연동해 판매 수수료를 버는 새로운 수익 구조. 카페24 연동 상품을 쇼츠에 연결하면 판매할 때마다 수익이 적립됩니다.",
};

const STEPS = [
  { n: "01", title: "운영 채널 등록", desc: "광고용 계정과 별개로, 내가 직접 운영할 '채널 운영용 유튜브 계정'을 등록합니다." },
  { n: "02", title: "쇼츠 제작 & 업로드", desc: "상품을 소개하는 숏폼(쇼츠) 영상을 제작해 내 유튜브 채널에 올립니다." },
  { n: "03", title: "링크 입력 → 상품 추천", desc: "업로드한 쇼츠 링크를 입력하면 영상 내용과 어울리는 상품을 자동으로 추천해 드립니다." },
  { n: "04", title: "상품 연동 & 수익 적립", desc: "추천 상품을 선택해 쇼츠에 연동하면, 시청자가 구매할 때마다 판매 수수료가 적립됩니다." },
];

const INCOME_TABLE = [
  { cat: "뷰티 (수분 세럼)",     price: "24,900",  rate: "12%", payout: "2,988" },
  { cat: "패션 (후드 티셔츠)",   price: "32,000",  rate: "15%", payout: "4,800" },
  { cat: "식품 (원두 커피)",     price: "21,900",  rate: "10%", payout: "2,190" },
  { cat: "디지털 (무선 이어폰)", price: "59,000",  rate: "8%",  payout: "4,720" },
  { cat: "반려 (관절 영양제)",   price: "29,000",  rate: "14%", payout: "4,060" },
];

const SIM = [
  { label: "가볍게 (월 4편)",   sales: "쇼츠당 월 5건 판매", income: "약 6~10만원" },
  { label: "꾸준히 (월 12편)",  sales: "쇼츠당 월 8건 판매", income: "약 25~40만원" },
  { label: "전업급 (월 30편)",  sales: "쇼츠당 월 12건 판매", income: "약 90~150만원" },
];

export default function RevenuePage() {
  return (
    <Guide path="/revenue/shorts-commerce">
      <Intro floor={6} title="내 쇼츠에 어울리는" accent="상품을 연결해요"
        description="유튜브 채널을 등록하고 영상과 어울리는 상품을 골라 보세요. 내 쇼츠에서 발생한 주문과 판매 수수료를 확인할 수 있어요.">
        <Start href="/creator/shorts-commerce">쇼츠 연결하기</Start><a href="#flow">연결 방법 보기</a>
      </Intro>
      <Steps id="flow" title="쇼츠와 상품을 연결하는 순서" steps={STEPS} />
      <Section title="상품별 수수료 예시" hint="판매가와 수수료율은 상품별로 달라요.">
        <Comparison labels={["상품", "판매가", "수수료율", "건당 수익"]}
          rows={INCOME_TABLE.map(p => [p.cat, p.price + "원", p.rate, p.payout + "원"])} />
      </Section>
      <Section title="월간 판매 예시" hint="예시 조건으로 계산한 금액이며 실제 수익은 판매 실적에 따라 달라요.">
        <div className="guide-grid">{SIM.map(p => <article key={p.label}>
          <small>{p.label}</small><h3>{p.income}</h3><p>{p.sales}</p>
        </article>)}</div>
      </Section>
      <NextGuide title="내 채널을 키워 보세요">
        <Link className="guide-btn" href="/creator/shorts-commerce">쇼츠 커머스</Link><Link href="/creator/community">SNS 커뮤니티</Link>
      </NextGuide>
    </Guide>
  );
}
