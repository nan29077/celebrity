// ===========================================================================
// 숏츠마켓 더미 데이터
// ===========================================================================

export type ShortsCategory =
  | "스포츠"
  | "오락"
  | "유머"
  | "음악"
  | "게임"
  | "뷰티/패션"
  | "푸드"
  | "여행"
  | "교육"
  | "테크/IT"
  | "반려동물"
  | "자연/아웃도어";

export const ALL_CATEGORIES: ShortsCategory[] = [
  "스포츠",
  "오락",
  "유머",
  "음악",
  "게임",
  "뷰티/패션",
  "푸드",
  "여행",
  "교육",
  "테크/IT",
  "반려동물",
  "자연/아웃도어",
];

export const ALL_TAGS = [
  "#바이럴",
  "#챌린지",
  "#먹방",
  "#일상",
  "#뮤직",
  "#댄스",
  "#운동",
  "#여행",
  "#코미디",
  "#리뷰",
];

export interface ShortsItem {
  id: string;
  title: string;
  description: string;
  category: ShortsCategory;
  tags: string[];
  price: number;
  views: number;
  embedUrl: string;
  thumbnailUrl: string;
  createdAt: string; // ISO date string
  seller: string;
  detailDescription: string;
}

// 실제 YouTube 인기 숏츠 Video ID 목록
const YT_IDS = [
  "dQw4w9WgXcQ", "jNQXAC9IVRw", "9bZkp7q19f0", "kJQP7kiw5Fk",
  "OPf0YbXqDm0", "JGwWNGJdvx8", "3tmd-ClpJxA", "hT_nvWreIhg",
  "CevxZvSJLk8", "XqZsoesa55w", "60ItHLz5WEA", "pRpeEdMmmQ0",
  "2vjPBrBU-TM", "YqeW9_5kURI", "IcrbM1l_BoI", "0KSOMA3QBU0",
  "7wtfhZwyrcc", "Zi_XLOBDo_Y", "tgbNymZ7vqY", "y6120QOlsfU",
  "fJ9rUzIMcZQ", "09R8_2nJtjg", "5ihS6UUljpY", "KQ6zr6kCPj8",
  "uelHwf8o7_U", "VuNIsY6JdUw", "eVTXPUF4Oz4", "1G4isv_Fylg",
  "HyHNuVaZJ-k", "ZZ5LpwO-An4", "nfWlot6h_JM", "mXGXtM07UMw",
  "AqAJLh9wuZ0", "QDk8u0q3kAI", "WChSr7bNmDs", "KeO1CGwKJE0",
  "OZF7TrJAP8s", "tRrVDFZjJbo", "9jPRkPJIePI", "XFkzRNyygfk",
  "rYEDA3JcQqw", "ViwtNLUqkMY", "lp-EO5I60KA", "Z0GFRcFm-aY",
  "7maJOI3QMu0", "AJnrByOucqg", "I_izvAbhExY", "dGwi12EgIzQ",
  "usdFRkUczIY", "H3v9unphfi0", "jM21QRs38bE", "Z3rKH7ysFHQ",
  "wRx5F8sCnJE", "aRfMGr-FDiY", "Ct6BUPvE2sM", "PkYDFq3sVlk",
  "RxoBqVarOc4", "4N1iwQxiHrs", "1ra55yCSmFo", "hsSuJBFk3jQ",
  "pDz08Mjpq5M", "9nL5hBiMqRI", "GNVxF0hFLmQ", "9bZkp7q19f0",
  "CRZIVpGiNJ8", "0pS1yh4Yth4", "dK5GsKCrC4c", "cGMWL8cOeAU",
  "Tb75RkfpHNM", "R3_BEfHGWRo", "cDr5UQh4Xk8", "esBNdB8sMQA",
  "p47fEXGaAB8", "BU8qRdRt9PY", "H3v9unphfi0", "MN_Ae-m3pVQ",
  "1_y9VMD6wkc", "A2VZ5OM7xQ0", "c0P-EWC9NLU", "LJ7LAXoL3h4",
  "FxzWGecEjPE", "yHKBe8OdR1E", "h1PfK0Ml0Ws", "1aMRSFLAFD4",
  "h0kqtKqGlGI", "DEMPxXxGSNQ", "fjwSgJkJrWI", "zABZyAoxtzs",
  "iS1g8spkIPk", "sRjCFKjKkM4", "Xt4rFGbBu6A", "x35pPl5XSUE",
  "z2Ot4BGTFLA", "OxIyD-3KAyI", "H-Mj9sHLwbY", "oSOmMHe2B9E",
  "7yW9o7hLVRM", "UmkRPALiO2A", "GpN0uj6NYSI", "p_RFM4nEdos",
  "fh_YGMCQLPU", "5AnLAWFCCE8", "wMH0e8kIZtE", "C6rNNSlMCMc",
  "sbkd0b2xKKY", "xMBLPHzPbNU", "PoFnLqhO7cw", "dGvNlhOhM-Q",
  "VHoT4N43jK8", "9LBiRm5pKhY", "oL3LMi1eoXA", "lDOZvuJmCPE",
  "FrLequ6dUdM", "i6LGJ7evrAg", "1xNkCDOxHKo", "NM8zsxyUd-8",
];

function ytId(i: number) {
  return YT_IDS[i % YT_IDS.length];
}
function ytEmbed(i: number) {
  return `https://www.youtube.com/embed/${ytId(i)}?rel=0&modestbranding=1`;
}
function ytThumb(i: number) {
  return `https://img.youtube.com/vi/${ytId(i)}/mqdefault.jpg`;
}

function price(seed: number) {
  const tiers = [3000, 5000, 8000, 10000, 12000, 15000, 18000, 20000, 25000, 30000, 35000, 40000, 50000];
  return tiers[seed % tiers.length];
}
function views(seed: number) {
  const base = [1200, 5400, 12000, 28000, 55000, 120000, 250000, 480000, 1000000, 2100000];
  return base[seed % base.length];
}
function date(daysAgo: number) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString();
}

const RAW: Omit<ShortsItem, "embedUrl" | "thumbnailUrl">[] = [
  // ── 스포츠 ──────────────────────────────────────────────────────────────────
  { id: "sp-001", title: "골든스테이트 3점슛 하이라이트", description: "NBA 명장면 모음", category: "스포츠", tags: ["#바이럴", "#운동"], price: price(0), views: views(0), createdAt: date(1), seller: "SportsPro", detailDescription: "NBA 최고의 3점슛 장면들을 60초 안에 압축한 하이라이트 쇼츠입니다. 구매 시 원본 파일과 자막 파일을 제공합니다. 소셜미디어 배포 라이선스 포함." },
  { id: "sp-002", title: "손흥민 프리킥 베스트컷", description: "EPL 클립", category: "스포츠", tags: ["#바이럴", "#챌린지"], price: price(1), views: views(1), createdAt: date(3), seller: "GoalKing", detailDescription: "손흥민 선수의 EPL 시즌 프리킥 베스트 5. 구매 후 유튜브·인스타·틱톡 배포에 활용하세요." },
  { id: "sp-003", title: "헬스 루틴 30일 챌린지", description: "홈트레이닝", category: "스포츠", tags: ["#운동", "#챌린지"], price: price(2), views: views(2), createdAt: date(5), seller: "FitLab", detailDescription: "30일 홈 헬스 루틴을 60초로 정리한 쇼츠. 구매 시 루틴표 PDF 포함." },
  { id: "sp-004", title: "수영 자유형 자세 교정법", description: "초보자 강습", category: "스포츠", tags: ["#운동"], price: price(3), views: views(3), createdAt: date(7), seller: "SwimCoach", detailDescription: "자유형 초보자를 위한 자세 교정 포인트 5가지. 60초 고퀄리티 쇼츠 영상입니다." },
  { id: "sp-005", title: "야구 배팅 스윙 폼 분석", description: "야구 레슨", category: "스포츠", tags: ["#운동"], price: price(4), views: views(4), createdAt: date(10), seller: "BaseballKR", detailDescription: "KBO 프로선수 배팅폼을 슬로모션으로 분석한 영상입니다." },
  { id: "sp-006", title: "테니스 서브 마스터하기", description: "테니스 기초", category: "스포츠", tags: ["#운동", "#챌린지"], price: price(5), views: views(5), createdAt: date(12), seller: "TennisTip", detailDescription: "테니스 입문자를 위한 서브 자세 완전 정복 쇼츠 영상입니다." },
  { id: "sp-007", title: "축구 드리블 스킬 TOP5", description: "풋살·축구 스킬", category: "스포츠", tags: ["#바이럴", "#운동"], price: price(6), views: views(6), createdAt: date(15), seller: "SoccerPro", detailDescription: "경기에서 실제로 쓸 수 있는 드리블 스킬 5가지를 정리한 쇼츠입니다." },
  { id: "sp-008", title: "마라톤 완주 비법 7가지", description: "달리기 가이드", category: "스포츠", tags: ["#운동"], price: price(7), views: views(7), createdAt: date(18), seller: "RunnerKim", detailDescription: "초보 마라토너를 위한 완주 비법 7가지를 깔끔하게 정리했습니다." },
  { id: "sp-009", title: "크로스핏 WOD 따라하기", description: "운동 영상", category: "스포츠", tags: ["#운동", "#챌린지"], price: price(8), views: views(8), createdAt: date(2), seller: "CrossKR", detailDescription: "오늘의 WOD를 60초 쇼츠로 압축했습니다. 루틴 PDF도 포함." },
  { id: "sp-010", title: "골프 퍼팅 자세 완벽정리", description: "골프 강습", category: "스포츠", tags: ["#운동"], price: price(9), views: views(9), createdAt: date(4), seller: "GolfMaster", detailDescription: "그린 위에서 1타를 줄이는 퍼팅 자세 포인트. 구매 시 퍼팅 드릴표 포함." },
  { id: "sp-011", title: "배드민턴 스매시 비결", description: "배드민턴 레슨", category: "스포츠", tags: ["#운동", "#바이럴"], price: price(10), views: views(10), createdAt: date(6), seller: "BadmintonKR", detailDescription: "스매시 타점을 극대화하는 그립과 스윙을 60초로 설명합니다." },
  // ── 오락 ──────────────────────────────────────────────────────────────────
  { id: "en-001", title: "버스킹 마술사 깜짝 리액션", description: "길거리 마술", category: "오락", tags: ["#바이럴", "#코미디"], price: price(11), views: views(11), createdAt: date(0), seller: "MagicShow", detailDescription: "길거리 마술사의 버스킹 현장을 담은 생생한 쇼츠 영상입니다." },
  { id: "en-002", title: "역대급 보드게임 대역전극", description: "보드게임 쇼츠", category: "오락", tags: ["#바이럴"], price: price(12), views: views(12), createdAt: date(2), seller: "BoardTV", detailDescription: "마지막 턴 대역전극을 담은 보드게임 하이라이트 쇼츠입니다." },
  { id: "en-003", title: "방탈출 최단기록 도전", description: "방탈출 클립", category: "오락", tags: ["#바이럴", "#챌린지"], price: price(13), views: views(13), createdAt: date(4), seller: "EscapeKR", detailDescription: "어메이징한 방탈출 최단기록 영상을 60초 쇼츠로 담았습니다." },
  { id: "en-004", title: "K-팝 아이돌 팬미팅 현장", description: "아이돌 팬미팅", category: "오락", tags: ["#뮤직", "#바이럴"], price: price(14), views: views(14), createdAt: date(6), seller: "FanMedia", detailDescription: "팬미팅 현장 분위기를 쇼츠로 압축한 영상입니다." },
  { id: "en-005", title: "즉흥 코미디 1분 쇼", description: "개그 쇼츠", category: "오락", tags: ["#코미디", "#바이럴"], price: price(15), views: views(15), createdAt: date(8), seller: "LaughBox", detailDescription: "즉흥 코미디 퍼포먼스를 담은 60초 쇼츠 영상입니다." },
  { id: "en-006", title: "서커스 아크로바틱 묘기", description: "서커스 클립", category: "오락", tags: ["#바이럴"], price: price(16), views: views(16), createdAt: date(9), seller: "CircusTV", detailDescription: "화려한 아크로바틱 묘기를 담은 고화질 쇼츠 영상입니다." },
  { id: "en-007", title: "버블쇼 아이들 반응 모음", description: "버블쇼 현장", category: "오락", tags: ["#바이럴", "#일상"], price: price(17), views: views(17), createdAt: date(11), seller: "BubbleShow", detailDescription: "아이들의 순수한 반응이 담긴 버블쇼 현장 쇼츠입니다." },
  { id: "en-008", title: "퀴즈 도전왕 60초 릴레이", description: "퀴즈 쇼츠", category: "오락", tags: ["#챌린지", "#바이럴"], price: price(18), views: views(18), createdAt: date(13), seller: "QuizKing", detailDescription: "60초 릴레이 퀴즈 도전 쇼츠입니다. 참가자 반응이 포인트!" },
  { id: "en-009", title: "스탠드업 코미디 명장면", description: "코미디 클립", category: "오락", tags: ["#코미디"], price: price(19), views: views(19), createdAt: date(14), seller: "StandUp", detailDescription: "스탠드업 코미디 명장면을 모아 편집한 쇼츠 영상입니다." },
  { id: "en-010", title: "서울 불꽃축제 드론뷰", description: "축제 클립", category: "오락", tags: ["#바이럴", "#여행"], price: price(20), views: views(20), createdAt: date(16), seller: "DroneEye", detailDescription: "서울 불꽃축제를 드론으로 촬영한 감동적인 쇼츠 영상입니다." },
  { id: "en-011", title: "놀이공원 롤러코스터 POV", description: "놀이동산 클립", category: "오락", tags: ["#바이럴", "#챌린지"], price: price(21), views: views(21), createdAt: date(17), seller: "ThrillCam", detailDescription: "롤러코스터 탑승자 시점으로 촬영한 짜릿한 POV 쇼츠입니다." },
  // ── 유머 ──────────────────────────────────────────────────────────────────
  { id: "hu-001", title: "고양이 vs 오이 공포반응", description: "고양이 유머", category: "유머", tags: ["#코미디", "#바이럴"], price: price(22), views: views(22), createdAt: date(0), seller: "CatLOL", detailDescription: "오이를 본 고양이의 반응을 담은 유머 쇼츠 영상입니다." },
  { id: "hu-002", title: "사무실 몰카 리액션 모음", description: "직장인 유머", category: "유머", tags: ["#코미디", "#일상"], price: price(23), views: views(23), createdAt: date(2), seller: "OfficePrank", detailDescription: "직장인 몰카 리액션 명장면 모음 쇼츠입니다." },
  { id: "hu-003", title: "아기 첫 레몬 반응", description: "아기 유머 클립", category: "유머", tags: ["#코미디", "#바이럴"], price: price(24), views: views(24), createdAt: date(4), seller: "BabyFace", detailDescription: "아기의 첫 레몬 맛 반응 영상. 귀엽고 웃긴 쇼츠입니다." },
  { id: "hu-004", title: "개 vs 고양이 집안 전쟁", description: "동물 코미디", category: "유머", tags: ["#코미디", "#바이럴"], price: price(25), views: views(25), createdAt: date(5), seller: "PetFight", detailDescription: "개와 고양이의 집안 신경전을 담은 유머 쇼츠 영상입니다." },
  { id: "hu-005", title: "악기 연주 초보 vs 고수", description: "음악 유머", category: "유머", tags: ["#코미디", "#뮤직"], price: price(26), views: views(26), createdAt: date(7), seller: "MusicFail", detailDescription: "초보와 고수의 악기 연주 차이를 유머러스하게 담은 쇼츠입니다." },
  { id: "hu-006", title: "번역 앱 오역 모음집", description: "번역 실수 유머", category: "유머", tags: ["#코미디", "#일상"], price: price(27), views: views(27), createdAt: date(9), seller: "TransFail", detailDescription: "AI 번역 앱 오역 실수를 모아 웃기게 편집한 쇼츠입니다." },
  { id: "hu-007", title: "요리 초보 주방 대참사", description: "쿠킹 실패 모음", category: "유머", tags: ["#코미디", "#먹방"], price: price(28), views: views(28), createdAt: date(11), seller: "ChefFail", detailDescription: "요리 초보의 주방 실수를 담은 유머 쇼츠 영상입니다." },
  { id: "hu-008", title: "AI 챗봇 황당한 답변 모음", description: "AI 유머", category: "유머", tags: ["#코미디", "#바이럴"], price: price(29), views: views(29), createdAt: date(13), seller: "AIFunny", detailDescription: "AI 챗봇의 황당하고 웃긴 답변들을 모아 편집한 쇼츠입니다." },
  { id: "hu-009", title: "지하철 노인 패션왕 등장", description: "길거리 유머", category: "유머", tags: ["#일상", "#바이럴"], price: price(30), views: views(30), createdAt: date(15), seller: "StreetLOL", detailDescription: "지하철에서 발견한 독특한 패션 센스를 담은 유머 쇼츠입니다." },
  { id: "hu-010", title: "부모님 게임 첫도전 반응", description: "부모님 게임 유머", category: "유머", tags: ["#코미디", "#게임"], price: price(31), views: views(31), createdAt: date(16), seller: "ParentGame", detailDescription: "부모님의 첫 게임 도전 반응을 담은 귀엽고 웃긴 쇼츠입니다." },
  { id: "hu-011", title: "직장인 퇴근 브이로그 현실판", description: "직장인 공감", category: "유머", tags: ["#일상", "#코미디"], price: price(32), views: views(32), createdAt: date(18), seller: "WorkLife", detailDescription: "직장인의 퇴근 현실을 웃기게 담은 공감 쇼츠 영상입니다." },
  // ── 음악 ──────────────────────────────────────────────────────────────────
  { id: "mu-001", title: "버스킹 버즈오디션 현장", description: "거리 공연 음악", category: "음악", tags: ["#뮤직", "#바이럴"], price: price(33), views: views(33), createdAt: date(1), seller: "BuskKR", detailDescription: "오디션 현장에서 이슈가 된 버스킹 퍼포먼스 쇼츠 영상입니다." },
  { id: "mu-002", title: "K팝 안무 따라하기 챌린지", description: "댄스 챌린지", category: "음악", tags: ["#댄스", "#챌린지", "#뮤직"], price: price(34), views: views(34), createdAt: date(2), seller: "KPopDance", detailDescription: "최신 K팝 히트곡 안무를 60초로 따라할 수 있도록 편집했습니다." },
  { id: "mu-003", title: "재즈 기타 즉흥연주 1분", description: "재즈 클립", category: "음악", tags: ["#뮤직"], price: price(35), views: views(35), createdAt: date(4), seller: "JazzLab", detailDescription: "재즈 기타리스트의 즉흥 연주를 담은 감성 쇼츠 영상입니다." },
  { id: "mu-004", title: "트로트 히트곡 메들리", description: "트로트 클립", category: "음악", tags: ["#뮤직", "#바이럴"], price: price(36), views: views(36), createdAt: date(6), seller: "TrotKing", detailDescription: "2024 트로트 히트곡 메들리를 60초 쇼츠로 담았습니다." },
  { id: "mu-005", title: "전통 국악 현대풍 편곡", description: "국악 퓨전", category: "음악", tags: ["#뮤직", "#바이럴"], price: price(37), views: views(37), createdAt: date(8), seller: "GugakFusion", detailDescription: "전통 국악을 현대풍으로 재편곡한 감동적인 쇼츠 영상입니다." },
  { id: "mu-006", title: "EDM 리믹스 댄스 클립", description: "EDM 쇼츠", category: "음악", tags: ["#댄스", "#뮤직", "#바이럴"], price: price(38), views: views(38), createdAt: date(10), seller: "EDMLab", detailDescription: "최신 EDM 리믹스에 맞춘 댄스 퍼포먼스 쇼츠입니다." },
  { id: "mu-007", title: "클래식 바이올린 감성 연주", description: "클래식 클립", category: "음악", tags: ["#뮤직"], price: price(39), views: views(39), createdAt: date(12), seller: "ViolinPro", detailDescription: "클래식 바이올린 연주를 감성적으로 담은 60초 쇼츠입니다." },
  { id: "mu-008", title: "인디밴드 홍대 공연 클립", description: "인디음악 현장", category: "음악", tags: ["#뮤직", "#일상"], price: price(40), views: views(40), createdAt: date(14), seller: "HongdaeLive", detailDescription: "홍대 인디밴드 공연의 생생한 현장을 담은 쇼츠 영상입니다." },
  { id: "mu-009", title: "피아노 ASMR 수면음악", description: "피아노 쇼츠", category: "음악", tags: ["#뮤직", "#일상"], price: price(41), views: views(41), createdAt: date(16), seller: "PianoASMR", detailDescription: "잠들기 전 듣기 좋은 피아노 ASMR 수면음악 쇼츠입니다." },
  { id: "mu-010", title: "힙합 사이퍼 1분 클립", description: "힙합 배틀", category: "음악", tags: ["#뮤직", "#챌린지"], price: price(42), views: views(42), createdAt: date(17), seller: "HipHopTV", detailDescription: "언더그라운드 힙합 사이퍼 현장을 담은 생생한 쇼츠입니다." },
  { id: "mu-011", title: "어쿠스틱 커버 모음", description: "커버곡 모음", category: "음악", tags: ["#뮤직", "#바이럴"], price: price(43), views: views(43), createdAt: date(19), seller: "AcousticKR", detailDescription: "인기곡 어쿠스틱 커버를 감성적으로 편집한 쇼츠 모음입니다." },
  // ── 게임 ──────────────────────────────────────────────────────────────────
  { id: "gm-001", title: "롤 다이아몬드 플레이 명장면", description: "LOL 게임플레이", category: "게임", tags: ["#바이럴", "#챌린지"], price: price(44), views: views(44), createdAt: date(0), seller: "LOLClip", detailDescription: "다이아몬드 랭크 플레이어의 명장면을 60초로 편집한 쇼츠입니다." },
  { id: "gm-002", title: "배그 치킨 혼자 다 잡는 법", description: "배틀그라운드 클립", category: "게임", tags: ["#바이럴", "#리뷰"], price: price(45), views: views(45), createdAt: date(2), seller: "BGMaster", detailDescription: "배그 치킨 달성 전략을 60초로 압축한 공략 쇼츠입니다." },
  { id: "gm-003", title: "마인크래프트 건축 타임랩스", description: "마크 건축 쇼츠", category: "게임", tags: ["#바이럴"], price: price(46), views: views(46), createdAt: date(4), seller: "MineBuild", detailDescription: "마인크래프트 대형 건축물을 타임랩스로 담은 감동 쇼츠입니다." },
  { id: "gm-004", title: "인디 게임 숨겨진 명작 추천", description: "게임 리뷰", category: "게임", tags: ["#리뷰", "#바이럴"], price: price(47), views: views(47), createdAt: date(6), seller: "IndieReview", detailDescription: "숨겨진 인디 게임 명작 5선을 60초 쇼츠로 소개합니다." },
  { id: "gm-005", title: "스트리트파이터 콤보 퍼팩트", description: "격투게임 클립", category: "게임", tags: ["#바이럴", "#챌린지"], price: price(48), views: views(48), createdAt: date(8), seller: "FightKR", detailDescription: "스트리트파이터 퍼팩트 클리어 콤보를 담은 하이라이트 쇼츠입니다." },
  { id: "gm-006", title: "VR 호러게임 리액션", description: "VR 게임 반응", category: "게임", tags: ["#바이럴", "#코미디"], price: price(49), views: views(49), createdAt: date(10), seller: "VRScream", detailDescription: "VR 호러게임 첫 도전 리액션을 담은 웃기고 무서운 쇼츠입니다." },
  { id: "gm-007", title: "닌텐도 스위치 신작 리뷰", description: "닌텐도 리뷰", category: "게임", tags: ["#리뷰"], price: price(50), views: views(50), createdAt: date(12), seller: "NinKR", detailDescription: "닌텐도 스위치 신작 게임을 60초 쇼츠로 리뷰합니다." },
  { id: "gm-008", title: "e스포츠 결승전 명장면", description: "e스포츠 하이라이트", category: "게임", tags: ["#바이럴"], price: price(51), views: views(51), createdAt: date(14), seller: "ESportTV", detailDescription: "e스포츠 결승전 명장면을 압축한 흥분되는 쇼츠 영상입니다." },
  { id: "gm-009", title: "레트로 게임기 컬렉션 공개", description: "게임기 컬렉션", category: "게임", tags: ["#리뷰", "#일상"], price: price(52), views: views(52), createdAt: date(16), seller: "RetroBox", detailDescription: "레트로 게임기 컬렉션을 자랑하는 쇼츠 영상입니다." },
  { id: "gm-010", title: "모바일게임 신기록 도전", description: "모바일 게임 클립", category: "게임", tags: ["#챌린지", "#바이럴"], price: price(53), views: views(53), createdAt: date(17), seller: "MobileGod", detailDescription: "모바일 게임 신기록 달성 과정을 담은 스릴 있는 쇼츠입니다." },
  { id: "gm-011", title: "겨울왕국 RPG 오픈월드 탐험", description: "RPG 게임 클립", category: "게임", tags: ["#바이럴"], price: price(54), views: views(54), createdAt: date(19), seller: "RPGKing", detailDescription: "오픈월드 RPG의 아름다운 겨울 맵을 탐험하는 쇼츠입니다." },
  // ── 뷰티/패션 ──────────────────────────────────────────────────────────────
  { id: "bf-001", title: "5분 출근 메이크업 루틴", description: "데일리 메이크업", category: "뷰티/패션", tags: ["#일상", "#리뷰"], price: price(55), views: views(55), createdAt: date(0), seller: "MakeupKR", detailDescription: "5분 안에 완성하는 출근 메이크업 루틴을 담은 뷰티 쇼츠입니다." },
  { id: "bf-002", title: "코디 변신 전후 비교", description: "패션 변신 클립", category: "뷰티/패션", tags: ["#일상", "#바이럴"], price: price(56), views: views(56), createdAt: date(2), seller: "FashionGlow", detailDescription: "옷장 속 아이템으로 180도 변신하는 코디 변신 쇼츠입니다." },
  { id: "bf-003", title: "올봄 헤어 트렌드 3가지", description: "헤어스타일 쇼츠", category: "뷰티/패션", tags: ["#바이럴", "#리뷰"], price: price(57), views: views(57), createdAt: date(4), seller: "HairTrend", detailDescription: "2024 봄 헤어 트렌드 3가지를 소개하는 뷰티 쇼츠입니다." },
  { id: "bf-004", title: "남성 스트리트 패션 하울", description: "남성 패션 쇼츠", category: "뷰티/패션", tags: ["#일상", "#리뷰"], price: price(58), views: views(58), createdAt: date(6), seller: "StreetMen", detailDescription: "서울 스트리트 남성 패션 하울을 60초로 담은 쇼츠입니다." },
  { id: "bf-005", title: "네일아트 초보 따라하기", description: "네일아트 쇼츠", category: "뷰티/패션", tags: ["#일상", "#챌린지"], price: price(59), views: views(59), createdAt: date(8), seller: "NailPop", detailDescription: "집에서 따라할 수 있는 네일아트 디자인을 60초 쇼츠로 소개합니다." },
  { id: "bf-006", title: "스킨케어 루틴 미니멀리즘", description: "미니멀 스킨케어", category: "뷰티/패션", tags: ["#일상", "#리뷰"], price: price(60), views: views(60), createdAt: date(10), seller: "SkinMin", detailDescription: "단 3단계로 완성하는 미니멀 스킨케어 루틴 쇼츠입니다." },
  { id: "bf-007", title: "빈티지 감성 코디법", description: "빈티지 패션 쇼츠", category: "뷰티/패션", tags: ["#일상", "#바이럴"], price: price(61), views: views(61), createdAt: date(12), seller: "VintageLook", detailDescription: "빈티지 감성 코디를 완성하는 팁을 담은 쇼츠입니다." },
  { id: "bf-008", title: "한복 현대식 스타일링", description: "한복 패션 쇼츠", category: "뷰티/패션", tags: ["#바이럴", "#일상"], price: price(62), views: views(62), createdAt: date(14), seller: "HanbokMod", detailDescription: "현대적으로 재해석한 한복 스타일링 쇼츠 영상입니다." },
  { id: "bf-009", title: "명품 향수 솔직리뷰", description: "향수 리뷰 쇼츠", category: "뷰티/패션", tags: ["#리뷰"], price: price(63), views: views(63), createdAt: date(16), seller: "PerfumeKR", detailDescription: "인기 명품 향수 5가지를 솔직하게 리뷰하는 쇼츠입니다." },
  { id: "bf-010", title: "썸머 바디케어 루틴", description: "여름 바디케어", category: "뷰티/패션", tags: ["#일상", "#리뷰"], price: price(64), views: views(64), createdAt: date(18), seller: "BodyPop", detailDescription: "여름 피부 관리를 위한 바디케어 루틴 쇼츠 영상입니다." },
  { id: "bf-011", title: "아이쉐도우 그라데이션 마스터", description: "아이 메이크업", category: "뷰티/패션", tags: ["#챌린지", "#리뷰"], price: price(65), views: views(65), createdAt: date(19), seller: "EyePop", detailDescription: "아이쉐도우 그라데이션을 60초로 따라하는 메이크업 쇼츠입니다." },
  // ── 푸드 ──────────────────────────────────────────────────────────────────
  { id: "fo-001", title: "편의점 신제품 대격돌 리뷰", description: "편의점 먹방", category: "푸드", tags: ["#먹방", "#리뷰", "#바이럴"], price: price(66), views: views(66), createdAt: date(0), seller: "ConveniFood", detailDescription: "이번 주 편의점 신제품 10가지를 60초 먹방으로 리뷰합니다." },
  { id: "fo-002", title: "집에서 만드는 마라탕", description: "요리 쇼츠", category: "푸드", tags: ["#먹방", "#일상"], price: price(67), views: views(67), createdAt: date(2), seller: "RecipeKR", detailDescription: "집에서 쉽게 만드는 마라탕 레시피 60초 쇼츠입니다." },
  { id: "fo-003", title: "전국 가성비 맛집 TOP5", description: "맛집 탐방 쇼츠", category: "푸드", tags: ["#먹방", "#여행", "#바이럴"], price: price(68), views: views(68), createdAt: date(4), seller: "MatjipKR", detailDescription: "가성비 좋은 전국 맛집 TOP5를 소개하는 쇼츠입니다." },
  { id: "fo-004", title: "디저트 3종 블라인드 테스트", description: "디저트 리뷰", category: "푸드", tags: ["#먹방", "#리뷰"], price: price(69), views: views(69), createdAt: date(6), seller: "DessertLab", detailDescription: "인기 디저트 3종의 블라인드 테스트 결과를 담은 쇼츠입니다." },
  { id: "fo-005", title: "라면 꿀조합 레시피", description: "라면 레시피 쇼츠", category: "푸드", tags: ["#먹방", "#일상", "#바이럴"], price: price(70), views: views(70), createdAt: date(7), seller: "RamenKing", detailDescription: "라면을 더 맛있게 먹는 꿀조합 레시피 60초 쇼츠입니다." },
  { id: "fo-006", title: "제주도 흑돼지 맛집 탐방", description: "제주 맛집", category: "푸드", tags: ["#먹방", "#여행", "#바이럴"], price: price(71), views: views(71), createdAt: date(9), seller: "JejuFood", detailDescription: "제주도 흑돼지 맛집을 직접 방문해 담은 먹방 쇼츠입니다." },
  { id: "fo-007", title: "인싸 도시락 만들기", description: "도시락 레시피", category: "푸드", tags: ["#일상", "#먹방"], price: price(72), views: views(72), createdAt: date(11), seller: "BentoKR", detailDescription: "SNS에 올리기 좋은 인싸 도시락 레시피 쇼츠입니다." },
  { id: "fo-008", title: "세계 길거리 음식 챌린지", description: "세계음식 쇼츠", category: "푸드", tags: ["#먹방", "#챌린지", "#여행"], price: price(73), views: views(73), createdAt: date(13), seller: "WorldFood", detailDescription: "세계 각국 길거리 음식을 도전하는 먹방 챌린지 쇼츠입니다." },
  { id: "fo-009", title: "비건 요리 하루 한끼", description: "비건 레시피", category: "푸드", tags: ["#일상", "#리뷰"], price: price(74), views: views(74), createdAt: date(15), seller: "VeganKR", detailDescription: "건강한 비건 한끼 레시피를 60초로 소개하는 쇼츠입니다." },
  { id: "fo-010", title: "홈베이킹 실패 없는 쿠키", description: "베이킹 쇼츠", category: "푸드", tags: ["#일상", "#챌린지"], price: price(75), views: views(75), createdAt: date(17), seller: "BakingKR", detailDescription: "초보도 실패 없이 만드는 홈베이킹 쿠키 레시피 쇼츠입니다." },
  { id: "fo-011", title: "카페 신메뉴 먹방 리뷰", description: "카페 먹방", category: "푸드", tags: ["#먹방", "#리뷰", "#일상"], price: price(76), views: views(76), createdAt: date(19), seller: "CafeTrip", detailDescription: "유명 카페 신메뉴를 솔직하게 리뷰하는 먹방 쇼츠입니다." },
  // ── 여행 ──────────────────────────────────────────────────────────────────
  { id: "tr-001", title: "발리 숨겨진 비밀 해변", description: "발리 여행 클립", category: "여행", tags: ["#여행", "#바이럴"], price: price(77), views: views(77), createdAt: date(1), seller: "BaliTrip", detailDescription: "발리의 숨겨진 비밀 해변을 드론으로 담은 아름다운 쇼츠입니다." },
  { id: "tr-002", title: "서울 야경 드론뷰 베스트", description: "서울 여행", category: "여행", tags: ["#여행", "#바이럴"], price: price(78), views: views(78), createdAt: date(3), seller: "SeoulDrone", detailDescription: "서울 야경의 아름다움을 드론으로 담은 감동 쇼츠 영상입니다." },
  { id: "tr-003", title: "일본 교토 벚꽃 축제 4K", description: "교토 여행", category: "여행", tags: ["#여행", "#바이럴"], price: price(79), views: views(79), createdAt: date(5), seller: "JapanLab", detailDescription: "교토 벚꽃 축제 현장을 4K로 담은 아름다운 쇼츠입니다." },
  { id: "tr-004", title: "혼자 떠나는 유럽 배낭여행", description: "유럽 배낭 쇼츠", category: "여행", tags: ["#여행", "#일상"], price: price(80), views: views(80), createdAt: date(7), seller: "EuroBackpack", detailDescription: "혼자 떠난 유럽 배낭여행의 생생한 현장을 담은 쇼츠입니다." },
  { id: "tr-005", title: "제주 오름 일출 촬영법", description: "제주 자연 쇼츠", category: "여행", tags: ["#여행", "#바이럴"], price: price(81), views: views(81), createdAt: date(9), seller: "JejuNature", detailDescription: "제주 오름에서 일출을 담는 촬영 팁과 아름다운 영상 쇼츠입니다." },
  { id: "tr-006", title: "방콕 야시장 먹방투어", description: "방콕 야시장", category: "여행", tags: ["#여행", "#먹방"], price: price(82), views: views(82), createdAt: date(11), seller: "BangkokFood", detailDescription: "방콕 야시장을 먹방으로 투어하는 생생한 쇼츠 영상입니다." },
  { id: "tr-007", title: "강원도 겨울 눈꽃 드라이브", description: "겨울 여행 쇼츠", category: "여행", tags: ["#여행", "#일상"], price: price(83), views: views(83), createdAt: date(13), seller: "WinterDrive", detailDescription: "강원도 겨울 설경 드라이브 코스를 담은 감성 쇼츠입니다." },
  { id: "tr-008", title: "뉴욕 타임스퀘어 24시간", description: "뉴욕 여행 쇼츠", category: "여행", tags: ["#여행", "#바이럴"], price: price(84), views: views(84), createdAt: date(15), seller: "NYCLab", detailDescription: "뉴욕 타임스퀘어를 24시간 담은 다이나믹한 쇼츠 영상입니다." },
  { id: "tr-009", title: "스페인 산티아고 순례길", description: "스페인 순례길", category: "여행", tags: ["#여행", "#일상"], price: price(85), views: views(85), createdAt: date(16), seller: "CaminoKR", detailDescription: "산티아고 순례길의 아름다움을 60초로 압축한 쇼츠입니다." },
  { id: "tr-010", title: "싱가포르 마리나베이 야경", description: "싱가포르 여행", category: "여행", tags: ["#여행", "#바이럴"], price: price(86), views: views(86), createdAt: date(17), seller: "SGTrip", detailDescription: "싱가포르 마리나베이 야경을 담은 화려한 쇼츠 영상입니다." },
  { id: "tr-011", title: "몰디브 수중 세계 스노클링", description: "몰디브 쇼츠", category: "여행", tags: ["#여행", "#바이럴"], price: price(87), views: views(87), createdAt: date(18), seller: "MaldiveDive", detailDescription: "몰디브 수중 세계를 스노클링으로 담은 아름다운 쇼츠입니다." },
  // ── 교육 ──────────────────────────────────────────────────────────────────
  { id: "ed-001", title: "영어 회화 하루 1문장 챌린지", description: "영어 교육 쇼츠", category: "교육", tags: ["#챌린지", "#일상"], price: price(88), views: views(88), createdAt: date(1), seller: "EnglishKR", detailDescription: "하루 1문장 영어 회화를 60초 쇼츠로 배우는 시리즈입니다." },
  { id: "ed-002", title: "수학 공식 60초 암기법", description: "수학 교육 쇼츠", category: "교육", tags: ["#바이럴", "#챌린지"], price: price(89), views: views(89), createdAt: date(3), seller: "MathKR", detailDescription: "60초 안에 수학 공식을 암기하는 비법 쇼츠입니다." },
  { id: "ed-003", title: "파이썬 코딩 입문 1분", description: "코딩 교육 쇼츠", category: "교육", tags: ["#리뷰", "#바이럴"], price: price(90), views: views(90), createdAt: date(5), seller: "CodeKR", detailDescription: "파이썬 입문자를 위한 1분 코딩 쇼츠 시리즈입니다." },
  { id: "ed-004", title: "역사 상식 퀴즈 챌린지", description: "역사 교육 쇼츠", category: "교육", tags: ["#챌린지", "#바이럴"], price: price(91), views: views(91), createdAt: date(7), seller: "HistoryKR", detailDescription: "역사 상식 퀴즈를 60초로 즐기는 교육 쇼츠입니다." },
  { id: "ed-005", title: "일본어 기초 히라가나 마스터", description: "일본어 교육", category: "교육", tags: ["#챌린지"], price: price(92), views: views(92), createdAt: date(9), seller: "JapaneseLab", detailDescription: "히라가나를 60초에 마스터하는 일본어 교육 쇼츠입니다." },
  { id: "ed-006", title: "독서 습관 만드는 3가지 팁", description: "독서 교육 쇼츠", category: "교육", tags: ["#일상", "#리뷰"], price: price(93), views: views(93), createdAt: date(11), seller: "ReadingKR", detailDescription: "독서 습관을 만드는 실전 팁 3가지를 담은 쇼츠입니다." },
  { id: "ed-007", title: "한자 100자 빠른 암기법", description: "한자 교육 쇼츠", category: "교육", tags: ["#챌린지", "#바이럴"], price: price(94), views: views(94), createdAt: date(13), seller: "HanjaKR", detailDescription: "한자 100자를 빠르게 암기하는 비법 쇼츠 영상입니다." },
  { id: "ed-008", title: "논리적 말하기 3단계", description: "말하기 교육 쇼츠", category: "교육", tags: ["#일상", "#리뷰"], price: price(95), views: views(95), createdAt: date(15), seller: "SpeakWell", detailDescription: "설득력 있게 말하는 논리적 스피치 3단계 쇼츠입니다." },
  { id: "ed-009", title: "경제 기초 용어 60초 정리", description: "경제 교육 쇼츠", category: "교육", tags: ["#리뷰", "#바이럴"], price: price(96), views: views(96), createdAt: date(16), seller: "EconKR", detailDescription: "경제 기초 용어 10가지를 60초로 정리한 교육 쇼츠입니다." },
  { id: "ed-010", title: "심리학 인지편향 쉬운 설명", description: "심리학 쇼츠", category: "교육", tags: ["#바이럴", "#리뷰"], price: price(97), views: views(97), createdAt: date(17), seller: "PsychoKR", detailDescription: "심리학 인지편향을 쉽게 설명하는 60초 교육 쇼츠입니다." },
  { id: "ed-011", title: "면접 성공 비결 5가지", description: "취업 교육 쇼츠", category: "교육", tags: ["#일상", "#바이럴"], price: price(98), views: views(98), createdAt: date(18), seller: "JobWin", detailDescription: "면접에서 합격하는 비결 5가지를 60초로 정리한 쇼츠입니다." },
  // ── 테크/IT ────────────────────────────────────────────────────────────────
  { id: "ti-001", title: "아이폰 숨겨진 기능 TOP5", description: "아이폰 팁 쇼츠", category: "테크/IT", tags: ["#리뷰", "#바이럴"], price: price(99), views: views(99), createdAt: date(0), seller: "TechTip", detailDescription: "아이폰에 숨겨진 꿀기능 TOP5를 60초로 소개하는 쇼츠입니다." },
  { id: "ti-002", title: "AI 챗봇 활용 업무 혁신", description: "AI 활용 쇼츠", category: "테크/IT", tags: ["#리뷰", "#바이럴"], price: price(100), views: views(100), createdAt: date(2), seller: "AIBiz", detailDescription: "AI 챗봇으로 업무 효율을 높이는 방법을 담은 테크 쇼츠입니다." },
  { id: "ti-003", title: "갤럭시 S24 vs 아이폰 비교", description: "스마트폰 비교 쇼츠", category: "테크/IT", tags: ["#리뷰", "#바이럴"], price: price(101), views: views(101), createdAt: date(4), seller: "PhoneReview", detailDescription: "갤럭시 S24와 아이폰 15를 60초로 비교하는 테크 쇼츠입니다." },
  { id: "ti-004", title: "노트북 배터리 2배 늘리는 법", description: "노트북 팁 쇼츠", category: "테크/IT", tags: ["#리뷰", "#일상"], price: price(102), views: views(102), createdAt: date(6), seller: "LaptopTip", detailDescription: "노트북 배터리 수명을 2배로 늘리는 설정 팁 쇼츠입니다." },
  { id: "ti-005", title: "스마트홈 DIY 구축법", description: "스마트홈 쇼츠", category: "테크/IT", tags: ["#리뷰", "#바이럴"], price: price(103), views: views(103), createdAt: date(8), seller: "SmartHome", detailDescription: "저렴하게 스마트홈을 구축하는 DIY 방법을 담은 쇼츠입니다." },
  { id: "ti-006", title: "ChatGPT 프롬프트 마스터", description: "AI 프롬프트 쇼츠", category: "테크/IT", tags: ["#리뷰", "#바이럴", "#챌린지"], price: price(104), views: views(104), createdAt: date(10), seller: "PromptKR", detailDescription: "ChatGPT를 200% 활용하는 프롬프트 팁 쇼츠입니다." },
  { id: "ti-007", title: "보안 취약점 피하는 5가지", description: "사이버보안 쇼츠", category: "테크/IT", tags: ["#리뷰"], price: price(105), views: views(105), createdAt: date(12), seller: "SecureIT", detailDescription: "일상에서 보안 취약점을 피하는 5가지 팁 쇼츠입니다." },
  { id: "ti-008", title: "게이밍 PC 견적 짜기 팁", description: "PC 조립 쇼츠", category: "테크/IT", tags: ["#리뷰", "#바이럴"], price: price(106), views: views(106), createdAt: date(14), seller: "PCBuild", detailDescription: "예산별 게이밍 PC 견적 짜기 팁을 담은 테크 쇼츠입니다." },
  { id: "ti-009", title: "유튜브 알고리즘 완벽 해석", description: "유튜브 팁 쇼츠", category: "테크/IT", tags: ["#바이럴", "#리뷰"], price: price(107), views: views(107), createdAt: date(15), seller: "YTAlgo", detailDescription: "유튜브 알고리즘을 완벽히 이해하는 60초 테크 쇼츠입니다." },
  { id: "ti-010", title: "드론 입문 구매 가이드", description: "드론 리뷰 쇼츠", category: "테크/IT", tags: ["#리뷰"], price: price(108), views: views(108), createdAt: date(16), seller: "DroneGuide", detailDescription: "드론 입문자를 위한 구매 가이드를 담은 테크 쇼츠입니다." },
  { id: "ti-011", title: "애플 워치 건강 기능 정리", description: "스마트워치 쇼츠", category: "테크/IT", tags: ["#리뷰", "#일상"], price: price(109), views: views(109), createdAt: date(17), seller: "WatchTip", detailDescription: "애플 워치 건강 기능을 60초로 완벽 정리한 쇼츠입니다." },
  // ── 반려동물 ───────────────────────────────────────────────────────────────
  { id: "pe-001", title: "강아지 첫 수영 도전기", description: "강아지 수영 클립", category: "반려동물", tags: ["#바이럴", "#일상"], price: price(110), views: views(110), createdAt: date(0), seller: "DogSwim", detailDescription: "강아지가 처음 수영에 도전하는 귀엽고 웃긴 쇼츠 영상입니다." },
  { id: "pe-002", title: "고양이 집사 테스트 모음", description: "고양이 집사 쇼츠", category: "반려동물", tags: ["#코미디", "#바이럴"], price: price(111), views: views(111), createdAt: date(2), seller: "CatTest", detailDescription: "집사를 인증하는 고양이 테스트 결과 모음 쇼츠입니다." },
  { id: "pe-003", title: "앵무새 노래 따라하기 챌린지", description: "앵무새 쇼츠", category: "반려동물", tags: ["#챌린지", "#바이럴"], price: price(112), views: views(112), createdAt: date(4), seller: "ParrotSing", detailDescription: "앵무새가 노래를 따라하는 귀여운 쇼츠 영상입니다." },
  { id: "pe-004", title: "대형견 소형견 우정 모음", description: "견종 비교 쇼츠", category: "반려동물", tags: ["#바이럴", "#코미디"], price: price(113), views: views(113), createdAt: date(6), seller: "DogFriend", detailDescription: "대형견과 소형견의 우정 어린 모습을 담은 쇼츠 모음입니다." },
  { id: "pe-005", title: "고슴도치 밥먹는 소리 ASMR", description: "고슴도치 ASMR", category: "반려동물", tags: ["#일상", "#바이럴"], price: price(114), views: views(114), createdAt: date(8), seller: "HedgeASMR", detailDescription: "고슴도치가 밥먹는 소리를 담은 귀여운 ASMR 쇼츠입니다." },
  { id: "pe-006", title: "강아지 재롱잔치 TOP10", description: "강아지 재롱 쇼츠", category: "반려동물", tags: ["#바이럴", "#코미디"], price: price(115), views: views(115), createdAt: date(10), seller: "DogTrick", detailDescription: "강아지 재롱 TOP10을 모아 편집한 귀여운 쇼츠 영상입니다." },
  { id: "pe-007", title: "고양이 vs 로봇청소기 전쟁", description: "고양이 유머 쇼츠", category: "반려동물", tags: ["#코미디", "#바이럴"], price: price(116), views: views(116), createdAt: date(12), seller: "CatRobot", detailDescription: "고양이와 로봇청소기의 신경전을 담은 유머 쇼츠입니다." },
  { id: "pe-008", title: "펫용품 솔직 리뷰 TOP5", description: "펫용품 리뷰", category: "반려동물", tags: ["#리뷰"], price: price(117), views: views(117), createdAt: date(14), seller: "PetReview", detailDescription: "인기 펫용품 TOP5를 솔직하게 리뷰하는 쇼츠 영상입니다." },
  { id: "pe-009", title: "강아지 분리불안 훈련법", description: "강아지 훈련 쇼츠", category: "반려동물", tags: ["#일상"], price: price(118), views: views(118), createdAt: date(16), seller: "DogTrain", detailDescription: "강아지 분리불안을 해결하는 훈련법을 60초로 설명한 쇼츠입니다." },
  { id: "pe-010", title: "고양이 그루밍 ASMR 1분", description: "고양이 ASMR", category: "반려동물", tags: ["#일상", "#바이럴"], price: price(119), views: views(119), createdAt: date(17), seller: "CatASMR", detailDescription: "고양이의 그루밍 소리를 담은 편안한 ASMR 쇼츠입니다." },
  { id: "pe-011", title: "도시 길고양이 밥주기 브이로그", description: "길고양이 쇼츠", category: "반려동물", tags: ["#일상", "#바이럴"], price: price(120), views: views(120), createdAt: date(18), seller: "StreetCat", detailDescription: "도시 길고양이에게 밥을 주는 감동 브이로그 쇼츠입니다." },
  // ── 자연/아웃도어 ──────────────────────────────────────────────────────────
  { id: "na-001", title: "지리산 일출 타임랩스", description: "등산 자연 쇼츠", category: "자연/아웃도어", tags: ["#여행", "#바이럴"], price: price(121), views: views(121), createdAt: date(1), seller: "MountainKR", detailDescription: "지리산 정상에서 담은 일출 타임랩스 쇼츠 영상입니다." },
  { id: "na-002", title: "한강 캠핑 브이로그", description: "한강 캠핑 쇼츠", category: "자연/아웃도어", tags: ["#일상", "#여행"], price: price(122), views: views(122), createdAt: date(3), seller: "CampHangang", detailDescription: "한강에서 하루 캠핑을 담은 감성 브이로그 쇼츠입니다." },
  { id: "na-003", title: "설악산 단풍 드론 4K", description: "설악 단풍 쇼츠", category: "자연/아웃도어", tags: ["#여행", "#바이럴"], price: price(123), views: views(123), createdAt: date(5), seller: "SeorakDrone", detailDescription: "설악산 단풍을 드론 4K로 촬영한 아름다운 쇼츠입니다." },
  { id: "na-004", title: "서핑 입문 완전정복", description: "서핑 쇼츠", category: "자연/아웃도어", tags: ["#챌린지", "#운동"], price: price(124), views: views(124), createdAt: date(7), seller: "SurfKR", detailDescription: "서핑 입문 과정을 60초로 완전 정복하는 쇼츠 영상입니다." },
  { id: "na-005", title: "낚시 대물 순간 포착", description: "낚시 쇼츠", category: "자연/아웃도어", tags: ["#바이럴", "#일상"], price: price(125), views: views(125), createdAt: date(9), seller: "FishKR", detailDescription: "낚시에서 대물을 잡는 순간을 포착한 짜릿한 쇼츠입니다." },
  { id: "na-006", title: "북한산 등산 야간 도전기", description: "야간 등산 쇼츠", category: "자연/아웃도어", tags: ["#챌린지", "#여행"], price: price(126), views: views(126), createdAt: date(11), seller: "NightClimb", detailDescription: "북한산 야간 등산 챌린지를 담은 짜릿한 쇼츠 영상입니다." },
  { id: "na-007", title: "별빛 아래 캠핑 ASMR", description: "캠핑 ASMR 쇼츠", category: "자연/아웃도어", tags: ["#일상", "#바이럴"], price: price(127), views: views(127), createdAt: date(13), seller: "StarCamp", detailDescription: "별빛 아래 캠핑 불소리와 자연음을 담은 ASMR 쇼츠입니다." },
  { id: "na-008", title: "한국 갯벌 조개잡이 체험", description: "갯벌 체험 쇼츠", category: "자연/아웃도어", tags: ["#일상", "#바이럴"], price: price(128), views: views(128), createdAt: date(15), seller: "TidalKR", detailDescription: "서해 갯벌에서 조개잡이 체험을 담은 생생한 쇼츠입니다." },
  { id: "na-009", title: "제주 용암동굴 탐험기", description: "동굴 탐험 쇼츠", category: "자연/아웃도어", tags: ["#여행", "#챌린지"], price: price(129), views: views(129), createdAt: date(16), seller: "CaveKR", detailDescription: "제주 용암동굴을 탐험하는 신비로운 쇼츠 영상입니다." },
  { id: "na-010", title: "패러글라이딩 하늘 비행 체험", description: "패러글라이딩 쇼츠", category: "자연/아웃도어", tags: ["#챌린지", "#바이럴"], price: price(130), views: views(130), createdAt: date(17), seller: "SkyFly", detailDescription: "패러글라이딩으로 하늘을 나는 짜릿한 체험 쇼츠입니다." },
  { id: "na-011", title: "제주 한라산 백록담 도전", description: "한라산 등산 쇼츠", category: "자연/아웃도어", tags: ["#챌린지", "#여행", "#바이럴"], price: price(131), views: views(131), createdAt: date(18), seller: "HallaSan", detailDescription: "한라산 백록담까지 도전하는 등산 과정을 담은 쇼츠 영상입니다." },
];

// embedUrl / thumbnailUrl 추가
export const SHORTS_DATA: ShortsItem[] = RAW.map((item, i) => ({
  ...item,
  embedUrl: ytEmbed(i),
  thumbnailUrl: ytThumb(i),
}));

export function getShortsById(id: string): ShortsItem | undefined {
  return SHORTS_DATA.find((s) => s.id === id);
}

export function getShortsByCategory(category: ShortsCategory): ShortsItem[] {
  return SHORTS_DATA.filter((s) => s.category === category);
}

export function getTopShorts(n = 6): ShortsItem[] {
  return [...SHORTS_DATA].sort((a, b) => b.views - a.views).slice(0, n);
}

export function getLatestShorts(n = 6): ShortsItem[] {
  return [...SHORTS_DATA]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, n);
}
