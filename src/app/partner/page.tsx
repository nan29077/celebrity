import Link from "next/link";
import { Crown, Video, Clapperboard, Wallet, Users, Store } from "lucide-react";
import { Guide, Intro, Section, Steps, NextGuide } from "@/components/guide";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { partnerFee, partnerReward, wonText } from "@/lib/partner";
import { beforeGateway, paymentMode } from "@/lib/payment/provider";
import { PartnerApplyButton } from "./PartnerApplyButton";

export const metadata = { title: "파트너 라운지" };
export const dynamic = "force-dynamic";

const benefitsFor = (reward: string) => [
  { Icon: Crown, title: "파트너 멤버십", desc: "멤버십 마크와 전용 대시보드에서 파트너 자격과 활동 내역을 확인해요." },
  { Icon: Video, title: "영상 제작과 판매", desc: "직접 제작한 영상을 판매하거나 브랜드의 요청에 따라 AI 영상을 제작해요." },
  { Icon: Clapperboard, title: "캠페인 참여", desc: "유튜브, 인스타그램, 틱톡, 페이스북에서 내 채널에 맞는 캠페인에 참여해요." },
  { Icon: Store, title: "쇼츠와 라이브", desc: "내 영상이나 방송에 상품을 연결하고 주문 내역을 확인해요." },
  { Icon: Users, title: "파트너 추천", desc: "초대한 크리에이터가 멤버십 결제를 완료하면 추천인에게 " + reward + "이 지급 대기로 적립돼요." },
  { Icon: Wallet, title: "내 수익 관리", desc: "영상 판매, 캠페인, 추천 내역을 한곳에서 확인하고 지급 가능한 금액을 출금 신청해요." },
];

const stepsFor = (fee: string) => [
  { title: "크리에이터 가입", desc: "추천 코드를 준비하고 크리에이터 계정을 만드세요." },
  { title: "멤버십 신청", desc: "신청 화면에서 혜택과 부가세를 포함한 1회 결제 금액 " + fee + "을 확인하세요." },
  { title: "대시보드 열기", desc: "결제가 완료되면 파트너 자격이 활성화되고 대시보드를 사용할 수 있어요." },
  { title: "첫 활동 시작", desc: "영상을 등록하거나 채널을 연결하고 원하는 캠페인에 지원하세요." },
];

export default async function PartnerPage() {
  const user = await getCurrentUser();
  const { settings } = getDb();
  const fee = wonText(partnerFee(settings));
  const benefits = benefitsFor(wonText(partnerReward(settings)));
  const steps = stepsFor(fee);
  const apply = <PartnerApplyButton fee={partnerFee(settings)} mock={!beforeGateway() && paymentMode() === "mock"} isLoggedIn={!!user} isCreator={user?.role === "creator"} isPartner={!!user?.is_partner} />;
  return (
    <Guide path="/partner">
      <Intro floor={8} title="크레비오" accent="파트너 라운지"
        description="영상 제작과 판매, 브랜드 캠페인, 채널 운영까지. 크리에이터를 위한 파트너 멤버십을 만나보세요.">
        {apply}<a href="#benefits">혜택 살펴보기</a>
      </Intro>
      <Section id="benefits" title="파트너로 할 수 있는 일">
        <div className="guide-grid">
          {benefits.map(({Icon, title, desc}) => (
            <article key={title}><Icon size={27} /><h3>{title}</h3><p>{desc}</p></article>
          ))}
        </div>
      </Section>
      <Steps title="파트너로 시작하는 순서" steps={steps} />
      <NextGuide title={`파트너 멤버십 · 1회 ${fee}`}>
        {apply}<Link href="/revenue/referral">추천 제도 안내</Link>
      </NextGuide>
      {user?.role === "creator" && !user.is_partner && (
        <p className="mt-6 text-center"><Link href="/withdraw" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">회원 탈퇴</Link></p>
      )}
    </Guide>
  );
}
