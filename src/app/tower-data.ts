// wide.webp에서 건물 중심, 방 너비, 장식 포함 외곽 너비, 각 층의 중심 높이 (%).
export const themes = [
  { id: "spring", name: "벚꽃 골목", center: 50, width: 26, exterior: 32, tint: "#fff3f5", levels: [15, 27, 36.5, 46, 55.5, 64.5, 73.5, 85] },
  { id: "summer", name: "여름 바닷가", center: 54, width: 23, exterior: 28, tint: "#eafaff", levels: [12, 24, 34, 43, 52, 60, 68, 81] },
  { id: "autumn", name: "단풍 서가", center: 51.5, width: 24, exterior: 28, tint: "#fff3e8", levels: [15.5, 27, 37, 47, 56.5, 65, 73.5, 83] },
  { id: "winter", name: "눈꽃 마을", center: 51.5, width: 21, exterior: 29, tint: "#eeefff", levels: [7, 17, 28, 38, 49, 58, 68, 82] },
  { id: "modern", name: "시티 갤러리", center: 49.6, width: 26, exterior: 31, tint: "#f2f6f9", levels: [15, 27, 37, 46, 54, 62, 71, 82] },
  { id: "candy", name: "딸기 봉봉", center: 49.5, width: 22.5, exterior: 26, tint: "#fff0f5", levels: [10, 24, 34, 44, 53, 62, 71, 84] },
  { id: "hanok", name: "한옥 사랑채", center: 50, width: 25, exterior: 31, tint: "#fff8ed", levels: [17, 29, 39, 47, 55, 63, 71, 83] },
  { id: "garden", name: "초록 온실", center: 51, width: 25, exterior: 32, tint: "#eff7e9", levels: [12, 24, 34, 43, 52, 61, 69, 82] },
  { id: "night", name: "별밤 아케이드", center: 50, width: 23, exterior: 26, tint: "#f5eeff", levels: [10, 22, 32, 41, 49, 57, 65, 77] },
  { id: "maker", name: "코발트 공방", center: 50, width: 23, exterior: 28, tint: "#fff6eb", levels: [15, 27, 36, 45, 54, 62, 70, 82] },
];

// 세로 그림의 건물 중심, 장식 포함 너비, 각 층의 중심 높이 (%).
const portrait = { center: 35.7, exterior: 55, levels: [20.5, 30, 38.5, 47, 55.5, 64, 73, 84] };
export const mobileTowers: Record<string, typeof portrait> = {
  spring: { ...portrait, exterior: 51 },
  summer: portrait,
  autumn: portrait,
  winter: { ...portrait, exterior: 56 },
  modern: portrait,
  candy: portrait,
  hanok: portrait,
  garden: { center: 35.5, exterior: 55, levels: [17.5, 27.5, 36.5, 45, 54, 62.5, 71.5, 82.5] },
  night: { center: 36, exterior: 55, levels: [18.5, 28, 36.5, 45, 54, 62.5, 71, 83] },
  maker: { center: 35.5, exterior: 54, levels: [17, 28, 36.5, 45, 54, 62.5, 71, 82.5] },
};

export function getTowerTheme(id?: string) {
  return themes.find(theme => theme.id === id) ?? themes[0];
}

export const floors = [
  {
    name: "파트너 라운지", image: "rooftop", href: "/partner", action: "파트너 혜택 보기",
    title: "나만의 크리에이터 활동을 시작해요",
    text: "크레비오 파트너가 되면 영상 판매와 브랜드 캠페인에 참여할 수 있어요. 활동에 필요한 멤버십과 신청 절차를 확인하세요.",
  },
  {
    name: "라이브 커머스", image: "studio", href: "/live-market", action: "라이브 마켓 둘러보기",
    title: "시청자와 실시간으로 만나요",
    text: "방송을 예약하고 소개할 상품을 연결해 보세요. 라이브 마켓에서는 방송 일정과 진행 중인 쇼핑 라이브를 볼 수 있어요.",
  },
  {
    name: "쇼츠 커머스", image: "sellers", href: "/revenue/shorts-commerce", action: "쇼츠 수익 구조 보기",
    title: "영상에 담은 상품을 판매해요",
    text: "유튜브 쇼츠 주소를 등록하고 내 채널에 어울리는 상품을 연결하세요. 상품마다 판매가와 수수료율, 건당 예상 수익을 확인할 수 있어요.",
  },
  {
    name: "AI 영상 제작", image: "stories", href: "/revenue/ai-video", action: "영상 제작 방법 보기",
    title: "아이디어를 한 편의 영상으로",
    text: "브랜드가 요청한 주제와 영상 길이를 확인하고 원하는 작업에 지원하세요. AI 도구로 만든 영상을 제출하면 검수를 거쳐 제작비가 정산돼요.",
  },
  {
    name: "숏폼 캠페인", image: "coupons", href: "/revenue/distribution", action: "캠페인 참여 방법 보기",
    title: "내 채널로 브랜드를 소개해요",
    text: "유튜브, 인스타그램, 틱톡 등 내 채널에 맞는 캠페인을 골라 보세요. 안내에 따라 숏폼을 게시하고 링크를 제출하면 참여 내역을 확인할 수 있어요.",
  },
  {
    name: "숏폼 마켓", image: "commerce", href: "/shorts-market", action: "숏폼 마켓 둘러보기",
    title: "완성한 숏폼이 필요한 사람에게",
    text: "크리에이터는 직접 제작한 영상을 등록해 판매하고, 구매자는 주제와 채널에 맞는 숏폼을 찾아 구매하거나 맞춤 제작을 의뢰할 수 있어요.",
  },
  {
    name: "맞춤 영상 의뢰", image: "consult", href: "/video-request", action: "맞춤 의뢰 방법 보기",
    title: "우리 브랜드에 맞는 영상을 찾아요",
    text: "소개할 제품, 영상의 분위기와 예산을 알려 주세요. 영상 구매자로 맞춤 숏폼을 의뢰하고 내 공간에서 진행 상황을 확인할 수 있어요.",
  },
  {
    name: "웰컴 로비", image: "about", href: "/signup", action: "회원가입하기",
    title: "크레비오에 오신 걸 환영해요",
    text: "영상 제작과 캠페인 참여는 크리에이터로, 숏폼 구매와 맞춤 의뢰는 영상 구매자로 시작하세요. 위층으로 올라가며 각 서비스를 둘러보세요.",
  },
];
