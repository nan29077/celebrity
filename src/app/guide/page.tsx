import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { Guide, Intro, NextGuide, Questions, Section } from "@/components/guide";
import { RoomArtwork } from "@/components/layout/building-theme";
import { floors } from "../tower-data";
import { getDb } from "@/lib/db";
import s from "./page.module.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "이용 가이드",
  description: "크레비오에서 영상 제작과 판매, 캠페인 참여, 숏폼 구매와 맞춤 의뢰를 시작하는 방법을 알아보세요.",
  alternates: { canonical: "/guide" },
};

const creator = [
  { floor: 8, text: "멤버십 혜택과 비용을 확인하고 파트너를 신청하세요. 활성화되면 내 공간에서 활동할 수 있어요." },
  { floor: 5, text: "캠페인에서 주제와 영상 길이, 마감일을 확인하세요. 선발되면 완성한 영상을 제출하고 검수를 받아요." },
  { floor: 4, text: "내 채널에 맞는 배포 캠페인을 고르세요. 안내에 따라 영상을 게시한 뒤 게시물 주소를 제출해요." },
  { floor: 6, text: "유튜브 채널을 등록하고 쇼츠 주소를 입력하세요. 상품을 연결하면 만들어지는 판매 페이지 주소를 쇼츠에 넣고, 팔릴 때마다 수수료를 받아요." },
];

const buyer = [
  { floor: 3, text: "주제별로 영상을 미리 보고 가격을 확인하세요. 마음에 드는 영상은 찜해 두고 비교할 수 있어요." },
  { floor: 2, text: "게시할 채널과 영상 길이, 예산, 납기일을 정하세요. 참고 영상과 꼭 넣을 문구를 함께 보내면 원하는 분위기를 전달하기 쉬워요." },
  { floor: 7, text: "방송 중에 상품과 옵션을 고르고 배송지를 입력하세요. 배송비를 포함한 금액과 사용할 수 있는 결제 수단을 주문 창에서 확인해요." },
];

function Services({ items }: { items: { floor: number; text: string }[] }) {
  return (
    <ul className={s.services}>
      {items.map(({ floor, text }) => {
        const room = floors[floors.length - floor];
        return (
          <li key={floor}>
            <Link href={room.href}>
              <div className={s.photo}>
                <RoomArtwork room={room.image} />
                <b>{floor}F</b>
              </div>
              <div className={s.copy}>
                <h3>{room.name}<ArrowUpRight size={19} aria-hidden="true" /></h3>
                <p>{text}</p>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** 최고관리자가 사이트 관리에서 적은 이용 방법 */
function Howto({ role }: { role: "creator" | "buyer" }) {
  const steps = (getDb().settings.site_howto_blocks ?? [])
    .filter((b) => b.title.trim() && (b.role === role || b.role === "all")).sort((a, b) => a.step - b.step);
  if (!steps.length) return null;
  return (
    <ol className="mb-6 grid gap-3 sm:grid-cols-3">
      {steps.map((b, i) => (
        <li key={i} className="rounded-2xl border border-gray-200 bg-white p-5">
          <span className="text-sm font-extrabold text-accent-700">{i + 1}단계</span>
          <h3 className="mt-1 font-bold text-gray-900">{b.title}</h3>
          <p className="mt-1 break-keep text-sm text-gray-600">{b.description}</p>
        </li>
      ))}
    </ol>
  );
}

export default function GuidePage() {
  const { referral_system_enabled: codeNeeded } = getDb().settings;
  return (
    <Guide path="/guide">
      <Intro floor={1} title="크레비오" accent="이용 가이드"
        description="직접 만든 숏폼을 판매하고 싶으세요? 브랜드에 맞는 영상이 필요하세요? 회원 유형별로 시작하는 방법을 알아보세요.">
        <a className="guide-btn" href="#creator">크리에이터 안내 <ArrowDown size={16} /></a>
        <a href="#buyer">영상 구매자 안내 <ArrowDown size={16} /></a>
      </Intro>
      <Section id="creator" title="크리에이터로 시작하기"
        hint={(codeNeeded ? "추천인 코드를 준비해 크리에이터로 가입하세요." : "크리에이터로 가입하세요.") + " 파트너가 되면 숏폼을 판매하거나 브랜드 캠페인에 참여할 수 있어요."}>
        <Howto role="creator" />
        <Services items={creator} />
      </Section>
      <Section id="buyer" title="영상 구매자로 시작하기"
        hint="영상 구매자는 추천인 코드 없이 가입할 수 있어요. 완성된 숏폼을 구매하거나 원하는 영상의 제작을 의뢰해 보세요.">
        <Howto role="buyer" />
        <Services items={buyer} />
      </Section>
      <Questions items={[
        { q: "직접 만든 숏폼은 어떻게 판매하나요?", a: "파트너 계정으로 내 공간의 ‘숏폼 판매’에서 등록을 신청하세요. 유튜브 주소와 영상 설명, 가격을 입력하고 구매자에게 제공할 원본 파일을 함께 올려 주세요. 한 명에게만 팔고 싶다면 ‘독점 영상 판매’에 등록하세요. 심사를 통과하면 숏폼 마켓에 공개돼요." },
        { q: "영상 제작과 배포 캠페인은 무엇을 제출하나요?", a: "제작에 참여했다면 요청에 맞춰 만든 영상 파일을 제출해요. 배포에 참여했다면 지정된 영상을 내 채널에 올리고 누구나 열어 볼 수 있는 게시물 주소를 제출하세요." },
        { q: "구매한 영상은 어디에서 다시 볼 수 있나요?", a: "구매자 내 공간의 ‘구매한 영상’에서 결제 상태를 확인하고 원본 파일을 내려받을 수 있어요." },
        { q: "맞춤 의뢰를 등록하면 바로 결제되나요?", a: "크리에이터의 제안을 검토하고 작업자를 선정할 때 제안 금액을 예치해요. ‘영상 제작 의뢰’에서 결과물을 확인하고 수정을 요청하거나 승인할 수 있어요. 승인하면 크리에이터에게 작업비가 지급돼요." },
        { q: "라이브 상품은 어떻게 결제하나요?", a: "주문 화면에서 결제 수단을 선택하세요. PG 심사 중에는 가상계좌와 상품권을 사용할 수 있어요. ‘상품 주문 내역’에서 입금 확인을 이어갈 수 있고, 테스트 상품권 PIN을 사용하면 주문 금액만 차감돼요. 실제로 송금하거나 실제 상품권 번호를 입력하지 마세요." },
        { q: "라이브 상품의 취소와 배송은 어디에서 확인하나요?", a: "구매자 내 공간에서 ‘상품 주문 내역’을 열어 보세요. 결제 완료 상태에서 주문을 취소하면 결제한 수단으로 환불돼요. 발송 후에는 택배사와 운송장 번호를 확인하고 상품을 받으면 ‘받았어요’를 눌러 주세요." },
      ]} />
      <NextGuide title="함께 활동할 크리에이터가 있나요?">
        <Link className="guide-btn" href="/revenue/referral">친구 초대 방법 보기 <ArrowUpRight size={17} /></Link>
      </NextGuide>
    </Guide>
  );
}
