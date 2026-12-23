import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { Guide, Intro, Steps, Questions, NextGuide } from "@/components/guide";

export const metadata = { title: "맞춤 영상 의뢰" };

export default async function VideoRequestGuide() {
  const user = await getCurrentUser();
  const [path, label] = user?.role === "buyer" ? ["/buyer/custom-requests/new", "영상 제작 의뢰하기"]
    : user?.role === "admin" ? ["/admin/custom-requests", "의뢰 관리하기"]
    : user?.role === "creator" ? ["/creator/shorts-market", "숏폼 판매 관리하기"]
    : ["/signup?role=buyer", "영상 구매자로 시작하기"];

  return (
    <Guide path="/video-request">
      <Intro floor={2} title="우리 브랜드에 맞춘" accent="숏폼 영상 의뢰"
        description="어떤 제품을 누구에게 보여 주고 싶으세요? 영상의 목적과 분위기, 예산을 정해 구매자 계정으로 제작을 의뢰해 보세요.">
        <Link className="guide-btn" href={path}>{label}<ArrowUpRight size={17} /></Link>
        <Link href="/shorts-market">완성된 영상 보기</Link>
      </Intro>
      <Steps title="맞춤 영상 의뢰 방법" steps={[
        { title: "브랜드 소개", desc: "제품이나 서비스를 소개하고 영상으로 전달할 핵심 내용을 적어 주세요." },
        { title: "영상 사양 선택", desc: "영상을 올릴 채널과 원하는 길이, 화면 비율을 정하세요." },
        { title: "스타일과 예산 설정", desc: "참고할 영상과 원하는 분위기를 알려 주세요. 사용권과 예산도 설정할 수 있어요." },
        { title: "의뢰서 제출", desc: "입력한 내용을 확인하고 제출하세요. 내 공간의 영상 제작 의뢰에서 진행 상황을 확인할 수 있어요." },
      ]} />
      <Questions items={[
        { q: "어떤 계정으로 의뢰할 수 있나요?", a: "영상 구매자로 로그인한 뒤 영상 제작 의뢰를 선택하세요. 브랜드 홍보용 영상도 같은 계정으로 의뢰할 수 있어요." },
        { q: "이미 만들어진 영상을 살 수 있나요?", a: "숏폼 마켓에서 판매 중인 영상의 미리보기와 가격을 확인하고 구매할 수 있어요." },
        { q: "캠페인에 참여하려면 어떻게 하나요?", a: "크리에이터는 운영팀이 공개한 캠페인을 확인하고 영상 제작 또는 배포에 참여할 수 있어요." },
      ]} />
      <NextGuide title="영상 제작과 배포에 참여하고 싶다면">
        <Link className="guide-btn" href="/revenue/ai-video">AI 영상 제작</Link>
        <Link href="/revenue/distribution">숏폼 캠페인</Link>
      </NextGuide>
    </Guide>
  );
}
