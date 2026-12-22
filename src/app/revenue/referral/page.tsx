import Link from "next/link";
import { Guide, Intro, Start, Steps, NextGuide, Questions } from "@/components/guide";

export const metadata = {
  title: "추천 수당 수익",
  description: "친구를 셀러브리티에 초대하는 방법과 추천 내역을 확인하세요.",
};

const STEPS = [
  { n: "01", title: "가입 완료", desc: "셀러브리티 크리에이터로 가입하면 즉시 본인만의 추천 코드와 추천 링크가 생성됩니다." },
  { n: "02", title: "링크 공유", desc: "SNS·카카오톡·이메일 등 어디서든 추천 링크를 공유하세요. 링크 클릭 시 추천 코드가 자동 적용됩니다." },
  { n: "03", title: "친구 가입", desc: "공유한 링크로 친구가 회원가입을 완료하면 추천 관계가 자동으로 등록됩니다." },
  { n: "04", title: "추천 수당 확인", desc: "추천 내역에서 지급 조건을 충족한 가입 건의 수당을 확인합니다." },
];

const FAQ = [
  { q: "추천 수당은 얼마인가요?", a: "추천 1건당 고정 수당이 지급됩니다. 정확한 금액은 관리자 설정에 따라 달라지며, 대시보드 '내 추천 현황' 메뉴에서 확인할 수 있습니다." },
  { q: "추천 인원 제한이 있나요?", a: "없습니다. 무제한으로 추천할 수 있으며, 추천한 인원만큼 수당이 누적됩니다." },
  { q: "추천 코드는 어떻게 받나요?", a: "셀러브리티 크리에이터로 가입하면 즉시 본인만의 추천 코드가 생성됩니다. 별도 신청 없이 대시보드에서 바로 확인할 수 있습니다." },
  { q: "수당은 언제 지급되나요?", a: "초대한 회원이 가입하고 지급 조건을 충족하면 지갑에 적립됩니다." },
  { q: "수당 출금은 어떻게 하나요?", a: "지갑에 적립된 수당은 최소 출금 금액 이상이 쌓이면 언제든 출금 신청이 가능합니다. 심사 후 1~3영업일 내 계좌로 입금됩니다." },
];

export default function RevenuePage() {
  return (
    <Guide path="/revenue/referral">
      <Intro floor={8} label="친구 초대" title="함께할 크리에이터를" accent="초대해 보세요"
        description="대시보드에서 내 추천 링크를 복사해 친구에게 보내세요. 추천으로 가입한 친구와 수당 내역은 내 추천 현황에서 볼 수 있어요.">
        <Start href="/creator/referrals">내 추천 현황</Start><a href="#how">초대 방법 보기</a>
      </Intro>
      <Steps id="how" title="링크 공유부터 수당 확인까지" steps={STEPS} />
      <Questions items={FAQ} />
      <NextGuide title="친구와 함께할 활동">
        <Link href="/revenue/ai-video" className="guide-btn">AI 영상 제작</Link><Link href="/revenue/distribution">숏폼 캠페인</Link>
      </NextGuide>
    </Guide>
  );
}
