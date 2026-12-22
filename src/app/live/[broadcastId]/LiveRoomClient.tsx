"use client";
import { Brand } from "@/components/brand";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import type { LiveBroadcast, Product } from "@/lib/schema";

// ─── 더미 채팅 생성기 ─────────────────────────────────────────────────────────
const CHAT_USERS = ["나비사랑", "파란하늘77", "구름위달빛", "봄날여행자", "햇살가득", "달빛소나타", "뭉게구름77", "별빛여행", "초록바람", "은하수길"];
const CHAT_MSGS  = [
  "안녕하세요! 방송 시작했어요?",
  "이 제품 실제로 써봤는데 진짜 좋아요 ✨",
  "가격이 얼마예요?",
  "배송 얼마나 걸리나요?",
  "와 진짜 예쁘다",
  "재고 얼마나 남았어요?",
  "구매했어요! 기대되네요 😊",
  "사이즈 어떻게 선택하나요?",
  "할인 코드 있나요?",
  "영상 화질 너무 좋다!",
  "언제까지 이 가격이에요?",
  "바로 사러 가야겠다!",
  "리뷰 영상도 올려주세요",
  "색상 다양하게 있나요?",
  "친구한테 공유했어요!",
];

function makeDummyChat(id: number) {
  const user = CHAT_USERS[id % CHAT_USERS.length];
  const msg  = CHAT_MSGS[id % CHAT_MSGS.length];
  const mins = Math.floor(id / 3);
  const secs = (id * 13) % 60;
  const time = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  return { id, user, msg, time };
}

type ChatMsg = { id: number; user: string; msg: string; time: string };

// ─── 구매 모달 ────────────────────────────────────────────────────────────────
function PurchaseModal({
  product,
  isLoggedIn,
  onClose,
}: {
  product: Product;
  isLoggedIn: boolean;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5">
          <div className="flex gap-4 mb-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={product.main_image_url} alt={product.name}
              className="h-20 w-20 rounded-xl object-cover shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-gray-900 leading-snug">{product.name}</p>
              <p className="mt-1 text-xs text-gray-400 line-clamp-2">{product.summary}</p>
              <div className="mt-2">
                {product.retail_price > product.price && (
                  <span className="text-xs text-gray-400 line-through mr-1">
                    {product.retail_price.toLocaleString()}원
                  </span>
                )}
                <span className="text-base font-extrabold text-accent-500">
                  {product.price.toLocaleString()}원
                </span>
              </div>
            </div>
          </div>

          {isLoggedIn ? (
            <>
              <p className="text-xs text-gray-500 mb-4">라이브 방송 특가로 구매하실 수 있습니다.</p>
              <button
                type="button"
                onClick={() => alert("결제 기능은 준비 중입니다.")}
                className="w-full rounded-xl bg-accent-400 py-3 text-sm font-bold text-black hover:bg-accent-500 transition"
              >
                바로 구매하기 ({product.price.toLocaleString()}원)
              </button>
            </>
          ) : (
            <>
              <p className="text-xs text-gray-500 mb-4">구매하려면 구매자(buyer) 계정으로 로그인하세요.</p>
              <Link
                href="/login"
                className="block w-full rounded-xl bg-accent-400 py-3 text-center text-sm font-bold text-black hover:bg-accent-500 transition"
              >
                로그인하러 가기
              </Link>
              <Link
                href="/signup/buyer"
                className="block mt-2 w-full rounded-xl border border-gray-200 py-3 text-center text-sm font-semibold text-gray-600 hover:bg-gray-50 transition"
              >
                구매자 회원가입
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full border-t border-gray-100 py-3 text-sm text-gray-400 hover:text-gray-600 transition"
        >
          닫기
        </button>
      </div>
    </div>
  );
}

// ─── 메인 클라이언트 컴포넌트 ─────────────────────────────────────────────────
export default function LiveRoomClient({
  broadcast,
  products,
  embedUrl,
  isLoggedIn,
}: {
  broadcast: LiveBroadcast;
  products: Product[];
  embedUrl: string;
  isLoggedIn: boolean;
}) {
  const [chats, setChats] = useState<ChatMsg[]>(() =>
    Array.from({ length: 10 }, (_, i) => makeDummyChat(i))
  );
  const [chatInput, setChatInput] = useState("");
  const [purchaseTarget, setPurchaseTarget] = useState<Product | null>(null);
  const [viewerCount, setViewerCount] = useState(1247);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const nextChatId = useRef(10);

  // ── 풀스크린 상태 ──────────────────────────────────────────────────────────
  const videoContainerRef = useRef<HTMLDivElement>(null);       // 데스크톱용
  const mobileVideoContainerRef = useRef<HTMLDivElement>(null); // 모바일용
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showProductSheet, setShowProductSheet] = useState(false);
  const [chatOverlay, setChatOverlay] = useState(false);

  // ── 모바일/데스크톱 레이아웃 감지 (하울링 방지: 화면 크기에 맞는 iframe만 마운트) ──
  const [isMobileLayout, setIsMobileLayout] = useState(false);

  useEffect(() => {
    const handler = () => {
      const fs = !!document.fullscreenElement;
      setIsFullscreen(fs);
      if (!fs) setShowProductSheet(false);
    };
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  useEffect(() => {
    const check = () => setIsMobileLayout(window.innerWidth < 1024);
    check();
    window.addEventListener("resize", check, { passive: true });
    return () => window.removeEventListener("resize", check);
  }, []);

  const toggleFullscreen = async () => {
    // 모바일(lg 미만)이면 모바일 ref 사용, 데스크톱이면 기존 ref 사용
    const isMobile = typeof window !== "undefined" && window.innerWidth < 1024;
    const ref = isMobile ? mobileVideoContainerRef : videoContainerRef;
    if (!ref.current) return;
    try {
      if (!document.fullscreenElement) {
        await ref.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // 풀스크린 미지원 브라우저 무시
    }
  };

  // 더미 채팅 자동 생성
  useEffect(() => {
    if (broadcast.status !== "live") return;
    const interval = setInterval(() => {
      const newMsg = makeDummyChat(nextChatId.current++);
      setChats((prev) => [...prev.slice(-49), newMsg]);
      setViewerCount((n) => n + Math.floor(Math.random() * 5) - 2);
    }, 2400);
    return () => clearInterval(interval);
  }, [broadcast.status]);

  // 채팅 자동 스크롤 (채팅 메시지 div 내부만 스크롤)
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [chats]);

  const sendChat = () => {
    if (!chatInput.trim()) return;
    const msg: ChatMsg = { id: nextChatId.current++, user: "나", msg: chatInput.trim(), time: new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }) };
    setChats((prev) => [...prev.slice(-49), msg]);
    setChatInput("");
  };

  // ── 공통 비디오 오버레이 버튼 & 풀스크린 UI ─────────────────────────────
  // forMobile: true=모바일 레이아웃에서 호출, false=데스크톱 레이아웃에서 호출
  // PC에서는 전체보기 버튼 없음 (3-C), 모바일 전체보기는 별도 UI (3-D)
  const VideoOverlays = ({ forMobile = false }: { forMobile?: boolean }) => {
    const isMobileFS = isFullscreen && forMobile;

    // ── 모바일 전체보기 모드: 영상 전체화면 + 우측 세로 아이콘 + 하단 채팅 ──
    if (isMobileFS) {
      return (
        <>
          {/* 우측 세로 아이콘 메뉴 */}
          <div className="absolute right-3 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-4">
            {/* 전체화면 종료 */}
            <button
              type="button"
              onClick={toggleFullscreen}
              className="rounded-xl bg-black/60 p-3 text-white hover:bg-black/80 transition"
              title="전체화면 종료"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/>
                <line x1="10" y1="14" x2="3" y2="21"/><line x1="21" y1="3" x2="14" y2="10"/>
              </svg>
            </button>
            {/* 상품 목록 토글 */}
            {products.length > 0 && (
              <button
                type="button"
                onClick={() => setShowProductSheet((v) => !v)}
                className="relative rounded-xl bg-black/60 p-3 text-white hover:bg-black/80 transition"
                title="방송 상품"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/>
                  <line x1="3" y1="6" x2="21" y2="6"/>
                  <path d="M16 10a4 4 0 01-8 0"/>
                </svg>
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-accent-400 text-[9px] font-bold text-black">
                  {products.length}
                </span>
              </button>
            )}
          </div>

          {/* 채팅 오버레이 (하단 입력창 위) */}
          <div className="absolute bottom-14 left-0 right-16 max-h-[40vh] flex flex-col justify-end pointer-events-none z-20 px-3 pb-2">
            <div className="space-y-1.5">
              {chats.slice(-12).map((c) => (
                <div key={c.id} className="flex gap-1.5 items-baseline">
                  <span className={`text-xs font-bold shrink-0 ${c.user === "나" ? "text-accent-400" : "text-white/90"}`}>{c.user}</span>
                  <span className="text-xs text-white/80 bg-black/50 px-2 py-0.5 rounded-md backdrop-blur-sm break-words">{c.msg}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 채팅 입력창 (하단 고정, 우측 아이콘 영역 제외) */}
          <div className="absolute bottom-0 left-0 right-14 z-20 flex items-center gap-2 px-3 py-2 bg-black/50 backdrop-blur-sm">
            {broadcast.status === "live" ? (
              isLoggedIn ? (
                <>
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && sendChat()}
                    placeholder="채팅 입력..."
                    className="flex-1 rounded-xl border border-gray-700 bg-gray-800/80 px-3 py-2 text-xs text-white placeholder:text-gray-500 focus:border-accent-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={sendChat}
                    className="rounded-xl bg-accent-400 px-3 py-2 text-xs font-bold text-black hover:bg-accent-500 transition shrink-0"
                  >
                    전송
                  </button>
                </>
              ) : (
                <Link href="/login" className="text-xs text-accent-400 hover:underline">
                  로그인 후 채팅 참여
                </Link>
              )
            ) : (
              <p className="text-xs text-gray-500">
                {broadcast.status === "scheduled" ? "방송 시작 전" : "방송이 종료되었습니다"}
              </p>
            )}
          </div>

          {/* 상품 바텀시트 */}
          {showProductSheet && (
            <div className="absolute inset-x-0 bottom-12 z-30 rounded-t-2xl bg-gray-900/95 backdrop-blur-md max-h-[50vh] overflow-y-auto custom-scrollbar">
              <div className="sticky top-0 flex items-center justify-between px-4 py-3 bg-gray-900/95 border-b border-gray-800">
                <h3 className="text-sm font-bold text-white">방송 상품 ({products.length})</h3>
                <button type="button" onClick={() => setShowProductSheet(false)} className="text-gray-400 hover:text-white text-lg leading-none">×</button>
              </div>
              <div className="p-3 space-y-2">
                {products.map((p) => {
                  const disc = p.retail_price > p.price ? Math.round((1 - p.price / p.retail_price) * 100) : 0;
                  return (
                    <div key={p.id} className="flex gap-3 rounded-xl border border-gray-800 bg-gray-800/50 p-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.main_image_url} alt={p.name} className="h-14 w-14 rounded-lg object-cover shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-white line-clamp-1">{p.name}</p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {disc > 0 && <span className="text-xs font-bold text-red-400">{disc}%</span>}
                          <span className="text-sm font-bold text-accent-400">{p.price.toLocaleString()}원</span>
                        </div>
                      </div>
                      <button type="button" onClick={() => setPurchaseTarget(p)} className="self-center rounded-lg bg-accent-400 px-3 py-1.5 text-xs font-bold text-black hover:bg-accent-500 transition shrink-0">구매</button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      );
    }

    // ── 일반 모드 / 데스크톱 풀스크린 오버레이 ──────────────────────────────
    return (
      <>
        {/* 전체보기 버튼: 모바일(forMobile=true)만 표시, PC에서는 제거 (3-C) */}
        {forMobile && (
          <button
            type="button"
            onClick={toggleFullscreen}
            className="absolute bottom-3 right-3 z-20 rounded-lg bg-black/60 p-2 text-white hover:bg-black/80 transition"
            title="전체보기"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/>
              <line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>
            </svg>
          </button>
        )}

        {/* 채팅 오버레이 토글 (일반 모드) */}
        {!isFullscreen && (
          <button
            type="button"
            onClick={() => setChatOverlay((v) => !v)}
            className={`absolute bottom-3 z-20 rounded-lg px-2 py-1.5 text-xs font-medium transition ${
              forMobile ? "right-14" : "right-3"
            } ${chatOverlay ? "bg-accent-400 text-black" : "bg-black/60 text-white hover:bg-black/80"}`}
            title="채팅 오버레이"
          >
            💬 오버레이
          </button>
        )}

        {/* 일반 모드: 채팅 오버레이 */}
        {chatOverlay && !isFullscreen && (
          <div className="absolute bottom-14 left-0 w-full max-h-[40%] flex flex-col justify-end px-3 pb-2 pointer-events-none">
            <div className="space-y-1.5">
              {chats.slice(-8).map((c) => (
                <div key={c.id} className="flex gap-1.5 items-baseline">
                  <span className={`text-xs font-bold shrink-0 ${c.user === "나" ? "text-accent-400" : "text-white/90"}`}>{c.user}</span>
                  <span className="text-xs text-white/80 bg-black/50 px-2 py-0.5 rounded-md backdrop-blur-sm">{c.msg}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 데스크톱 풀스크린 오버레이 UI */}
        {isFullscreen && !forMobile && (
          <>
            {/* 상단: 방송 제목 + LIVE 뱃지 */}
            <div className="absolute top-3 left-4 right-20 flex items-center gap-2 z-20">
              {broadcast.status === "live" && (
                <span className="inline-flex items-center gap-1 rounded-md bg-red-500 px-2 py-0.5 text-xs font-bold text-white shrink-0">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                  LIVE
                </span>
              )}
              <span className="text-sm font-semibold text-white/90 truncate drop-shadow">{broadcast.title}</span>
              {broadcast.status === "live" && (
                <span className="ml-auto flex items-center gap-1 text-xs text-white/70 shrink-0">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/>
                  </svg>
                  {viewerCount.toLocaleString()}명
                </span>
              )}
            </div>

            {/* 채팅 오버레이 (좌측 하단) */}
            <div className="absolute bottom-20 left-4 w-72 max-h-[45vh] flex flex-col justify-end pointer-events-none z-20">
              <div className="space-y-2 overflow-hidden">
                {chats.slice(-12).map((c) => (
                  <div key={c.id} className="flex gap-2 items-start">
                    <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-400/30 text-[10px] font-bold text-accent-400">
                      {c.user[0]}
                    </div>
                    <div className="bg-black/55 backdrop-blur-sm rounded-lg px-2 py-1 max-w-full">
                      <span className={`text-xs font-semibold mr-1 ${c.user === "나" ? "text-accent-300" : "text-gray-300"}`}>{c.user}</span>
                      <span className="text-xs text-white/85 break-words">{c.msg}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 하단 고정: 채팅 입력 + 상품 버튼 */}
            <div className="absolute bottom-0 left-0 right-0 z-20 flex items-center gap-2 px-4 py-3 bg-black/60 backdrop-blur-sm">
              {broadcast.status === "live" ? (
                isLoggedIn ? (
                  <>
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && sendChat()}
                      placeholder="채팅 입력..."
                      className="flex-1 rounded-xl border border-gray-700 bg-gray-800/80 px-3 py-2 text-xs text-white placeholder:text-gray-500 focus:border-accent-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={sendChat}
                      className="rounded-xl bg-accent-400 px-3 py-2 text-xs font-bold text-black hover:bg-accent-500 transition"
                    >
                      전송
                    </button>
                  </>
                ) : (
                  <Link href="/login" className="text-xs text-accent-400 hover:underline">
                    로그인 후 채팅 참여
                  </Link>
                )
              ) : (
                <p className="text-xs text-gray-500">
                  {broadcast.status === "scheduled" ? "방송 시작 전" : "방송이 종료되었습니다"}
                </p>
              )}

              {products.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowProductSheet((v) => !v)}
                  className="ml-auto flex items-center gap-1.5 rounded-xl bg-accent-400 px-3 py-2 text-xs font-bold text-black hover:bg-accent-500 transition shrink-0"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/>
                    <line x1="3" y1="6" x2="21" y2="6"/>
                    <path d="M16 10a4 4 0 01-8 0"/>
                  </svg>
                  상품 ({products.length})
                </button>
              )}
            </div>

            {/* 상품 바텀시트 */}
            {showProductSheet && (
              <div className="absolute inset-x-0 bottom-14 z-30 rounded-t-2xl bg-gray-900/95 backdrop-blur-md max-h-[50vh] overflow-y-auto custom-scrollbar">
                <div className="sticky top-0 flex items-center justify-between px-4 py-3 bg-gray-900/95 border-b border-gray-800">
                  <h3 className="text-sm font-bold text-white">방송 상품 ({products.length})</h3>
                  <button
                    type="button"
                    onClick={() => setShowProductSheet(false)}
                    className="text-gray-400 hover:text-white text-lg leading-none"
                  >
                    ×
                  </button>
                </div>
                <div className="p-3 space-y-2">
                  {products.map((p) => {
                    const disc = p.retail_price > p.price ? Math.round((1 - p.price / p.retail_price) * 100) : 0;
                    return (
                      <div key={p.id} className="flex gap-3 rounded-xl border border-gray-800 bg-gray-800/50 p-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.main_image_url} alt={p.name} className="h-14 w-14 rounded-lg object-cover shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-white line-clamp-1">{p.name}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {disc > 0 && <span className="text-xs font-bold text-red-400">{disc}%</span>}
                            <span className="text-sm font-bold text-accent-400">{p.price.toLocaleString()}원</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPurchaseTarget(p)}
                          className="self-center rounded-lg bg-accent-400 px-3 py-1.5 text-xs font-bold text-black hover:bg-accent-500 transition shrink-0"
                        >
                          구매
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </>
    );
  };

  return (
    // 모바일: h-screen overflow-hidden flex-col (스크롤 없음, 영상 고정)
    // 데스크톱: 기존 min-h-screen 방식 유지
    <div className="h-screen overflow-hidden flex flex-col lg:min-h-screen lg:h-auto lg:overflow-visible lg:block bg-gray-950 text-white">

      {/* 헤더 */}
      <header className="flex-shrink-0 sticky top-0 z-40 border-b border-gray-800 bg-gray-950/95 backdrop-blur-sm px-4 py-3">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <Link href="/" className="text-lg font-black tracking-tight shrink-0">
            <Brand light />
          </Link>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-white text-sm truncate">{broadcast.title}</p>
            <p className="text-xs text-gray-400">{broadcast.creator_name}</p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {broadcast.status === "live" && (
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-md bg-red-500 px-2 py-0.5 text-xs font-bold text-white">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                  LIVE
                </span>
                <span className="flex items-center gap-1 text-xs text-gray-400">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/>
                  </svg>
                  {viewerCount.toLocaleString()}
                </span>
              </div>
            )}
            {broadcast.status === "scheduled" && (
              <span className="rounded-md bg-accent-400/20 border border-accent-400/30 px-2 py-0.5 text-xs font-semibold text-accent-400">예정</span>
            )}
            {broadcast.status === "ended" && (
              <span className="rounded-md bg-gray-800 border border-gray-700 px-2 py-0.5 text-xs font-semibold text-gray-500">종료됨</span>
            )}
          </div>
        </div>
      </header>

      {/* ══════════════════════════════════════════════════════════════════════
          모바일 레이아웃 (lg 미만)
          - 영상: flex-shrink-0, aspect-video로 상단 고정
          - 하단: flex-1 overflow-y-auto로 내부 스크롤
      ══════════════════════════════════════════════════════════════════════ */}
      <div className="flex flex-col flex-1 overflow-hidden lg:hidden">

        {/* 영상 영역: 항상 상단 고정, 채팅 스크롤에 영향 안 받음 */}
        <div
          ref={mobileVideoContainerRef}
          className={`flex-shrink-0 relative w-full overflow-hidden bg-black${isFullscreen ? " h-full" : ""}`}
        >
          <div className={isFullscreen ? "relative h-full w-full" : "aspect-video relative w-full"}>
            {/* 인라인 비디오 콘텐츠 (모바일) — 인라인 컴포넌트로 감싸면 매 렌더마다
                새 컴포넌트 타입으로 인식되어 iframe이 remount됨 → 직접 JSX 사용 */}
            {broadcast.status === "scheduled" ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-900">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-accent-400 mb-3">
                  <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                </svg>
                <p className="text-gray-300 font-semibold">방송 시작 전입니다</p>
                <p className="text-gray-500 text-sm mt-1">잠시 후 방송이 시작됩니다</p>
              </div>
            ) : broadcast.status === "ended" ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-900">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-gray-600 mb-3">
                  <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
                </svg>
                <p className="text-gray-400">방송이 종료되었습니다</p>
              </div>
            ) : isMobileLayout ? (
              <iframe
                src={embedUrl}
                className="absolute inset-0 h-full w-full"
                title={broadcast.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            ) : null}
            <VideoOverlays forMobile={true} />
          </div>
        </div>

        {/* 하단 스크롤 영역: 방송 정보 + 상품 + 채팅 */}
        <div className="flex-1 overflow-y-auto">

          {/* 방송 정보 카드 */}
          <div className="px-4 pt-3">
            <div className="rounded-2xl border border-gray-800 bg-gray-900 p-4">
              <div className="flex items-center gap-2 mb-2">
                {broadcast.status === "live" && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-red-500 px-2 py-0.5 text-xs font-bold text-white">
                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                    LIVE
                  </span>
                )}
                {broadcast.status === "scheduled" && (
                  <span className="rounded-md bg-accent-400/20 border border-accent-400/30 px-2 py-0.5 text-xs font-semibold text-accent-400">예정</span>
                )}
                {broadcast.status === "ended" && (
                  <span className="rounded-md bg-gray-800 border border-gray-700 px-2 py-0.5 text-xs font-semibold text-gray-500">종료됨</span>
                )}
                {broadcast.status === "live" && (
                  <span className="flex items-center gap-1 text-xs text-gray-400">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/>
                    </svg>
                    {viewerCount.toLocaleString()}명 시청 중
                  </span>
                )}
              </div>
              <h1 className="text-base font-bold text-white">{broadcast.title}</h1>
              {broadcast.description && (
                <p className="mt-2 text-sm text-gray-400">{broadcast.description}</p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                <span className="flex items-center gap-1">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/>
                  </svg>
                  {broadcast.creator_name}
                </span>
                <span>·</span>
                <span>{new Date(broadcast.created_at).toLocaleDateString("ko-KR")}</span>
              </div>
            </div>
          </div>

          {/* 모바일 상품 목록 */}
          {products.length > 0 && (
            <div className="px-4 mt-4">
              <h2 className="mb-3 font-bold text-white text-sm flex items-center gap-2">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-accent-400">
                  <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/>
                </svg>
                방송 상품 ({products.length})
              </h2>
              <div className="space-y-2">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} onBuy={() => setPurchaseTarget(product)} />
                ))}
              </div>
            </div>
          )}

          {/* 채팅 */}
          <div className="px-4 mt-4 pb-4">
            <div className="flex flex-col rounded-2xl border border-gray-800 bg-gray-900 overflow-hidden h-80">
              <div className="flex items-center gap-2 border-b border-gray-800 px-4 py-3 shrink-0">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-accent-400">
                  <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
                </svg>
                <h2 className="text-sm font-bold text-white">실시간 채팅</h2>
                {broadcast.status === "live" && (
                  <span className="ml-auto text-xs text-gray-500">{chats.length}개 메시지</span>
                )}
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0 custom-scrollbar">
                {broadcast.status === "scheduled" ? (
                  <div className="flex h-full items-center justify-center">
                    <p className="text-xs text-gray-600">방송 시작 후 채팅이 활성화됩니다.</p>
                  </div>
                ) : (
                  chats.map((c) => (
                    <div key={c.id} className="flex gap-2">
                      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-400/20 text-xs font-bold text-accent-400">
                        {c.user[0]}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline gap-1.5">
                          <span className={`text-xs font-semibold ${c.user === "나" ? "text-accent-400" : "text-gray-300"}`}>{c.user}</span>
                          <span className="text-xs text-gray-600">{c.time}</span>
                        </div>
                        <p className="text-xs text-gray-400 break-words">{c.msg}</p>
                      </div>
                    </div>
                  ))
                )}
                <div ref={chatEndRef} />
              </div>
              <div className="border-t border-gray-800 p-3 shrink-0">
                {broadcast.status === "live" ? (
                  isLoggedIn ? (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && sendChat()}
                        placeholder="채팅 입력..."
                        className="flex-1 rounded-xl border border-gray-700 bg-gray-800 px-3 py-2 text-xs text-white placeholder:text-gray-600 focus:border-accent-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={sendChat}
                        className="rounded-xl bg-accent-400 px-3 py-2 text-xs font-bold text-black hover:bg-accent-500 transition"
                      >
                        전송
                      </button>
                    </div>
                  ) : (
                    <Link href="/login" className="block w-full rounded-xl border border-gray-700 py-2 text-center text-xs text-gray-500 hover:border-accent-400/50 hover:text-accent-400 transition">
                      로그인 후 채팅에 참여하세요
                    </Link>
                  )
                ) : (
                  <p className="text-center text-xs text-gray-600">
                    {broadcast.status === "scheduled" ? "방송 시작 전" : "방송이 종료되었습니다"}
                  </p>
                )}
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          데스크톱 레이아웃 (lg 이상) — 기존 코드 그대로 유지
      ══════════════════════════════════════════════════════════════════════ */}
      <div className="hidden lg:block">
        <div className="mx-auto max-w-7xl px-4 py-4">
          <div className="flex flex-col lg:flex-row lg:gap-5">

            {/* ── 좌측: 영상 + 방송 정보 (sticky) ──────────────────────────── */}
            <div className="w-full lg:w-[65%]">
              <div className="sticky top-[57px] z-10 space-y-4 bg-gray-950 pb-4">

                {/* 영상 플레이어 (풀스크린 컨테이너) */}
                <div
                  ref={videoContainerRef}
                  className="relative w-full overflow-hidden rounded-2xl bg-black h-[70vh]"
                >
                  {/* 인라인 비디오 콘텐츠 (데스크톱) */}
                  {broadcast.status === "scheduled" ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-900">
                      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-accent-400 mb-3">
                        <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                      </svg>
                      <p className="text-gray-300 font-semibold">방송 시작 전입니다</p>
                      <p className="text-gray-500 text-sm mt-1">잠시 후 방송이 시작됩니다</p>
                    </div>
                  ) : broadcast.status === "ended" ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-900">
                      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-gray-600 mb-3">
                        <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
                      </svg>
                      <p className="text-gray-400">방송이 종료되었습니다</p>
                    </div>
                  ) : !isMobileLayout ? (
                    <iframe
                      src={embedUrl}
                      className="absolute inset-0 h-full w-full"
                      title={broadcast.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  ) : null}
                  <VideoOverlays forMobile={false} />
                </div>

                {/* 방송 정보 카드 (영상 하단) */}
                <div className="rounded-2xl border border-gray-800 bg-gray-900 p-4 sm:p-5">
                  <div className="flex items-center gap-2 mb-2">
                    {broadcast.status === "live" && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-red-500 px-2 py-0.5 text-xs font-bold text-white">
                        <span className="inline-block h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                        LIVE
                      </span>
                    )}
                    {broadcast.status === "scheduled" && (
                      <span className="rounded-md bg-accent-400/20 border border-accent-400/30 px-2 py-0.5 text-xs font-semibold text-accent-400">예정</span>
                    )}
                    {broadcast.status === "ended" && (
                      <span className="rounded-md bg-gray-800 border border-gray-700 px-2 py-0.5 text-xs font-semibold text-gray-500">종료됨</span>
                    )}
                    {broadcast.status === "live" && (
                      <span className="flex items-center gap-1 text-xs text-gray-400">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/>
                        </svg>
                        {viewerCount.toLocaleString()}명 시청 중
                      </span>
                    )}
                  </div>
                  <h1 className="text-base sm:text-lg font-bold text-white">{broadcast.title}</h1>
                  {broadcast.description && (
                    <p className="mt-2 text-sm text-gray-400">{broadcast.description}</p>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                    <span className="flex items-center gap-1">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/>
                      </svg>
                      {broadcast.creator_name}
                    </span>
                    <span>·</span>
                    <span>{new Date(broadcast.created_at).toLocaleDateString("ko-KR")}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* ── 우측 사이드바: 채팅 + 상품 ────────────────────────────────── */}
            <div className="w-full lg:w-[35%] mt-4 lg:mt-0 flex flex-col gap-4 lg:h-[calc(100vh-80px)] lg:sticky lg:top-20">
              {/* 채팅 */}
              <div className="flex flex-col rounded-2xl border border-gray-800 bg-gray-900 overflow-hidden" style={{ height: "420px" }}>
                <div className="flex items-center gap-2 border-b border-gray-800 px-4 py-3 shrink-0">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-accent-400">
                    <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
                  </svg>
                  <h2 className="text-sm font-bold text-white">실시간 채팅</h2>
                  {broadcast.status === "live" && (
                    <span className="ml-auto text-xs text-gray-500">{chats.length}개 메시지</span>
                  )}
                </div>

                {/* 채팅 메시지 */}
                <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0 custom-scrollbar">
                  {broadcast.status === "scheduled" ? (
                    <div className="flex h-full items-center justify-center">
                      <p className="text-xs text-gray-600">방송 시작 후 채팅이 활성화됩니다.</p>
                    </div>
                  ) : (
                    chats.map((c) => (
                      <div key={c.id} className="flex gap-2">
                        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-400/20 text-xs font-bold text-accent-400">
                          {c.user[0]}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-baseline gap-1.5">
                            <span className={`text-xs font-semibold ${c.user === "나" ? "text-accent-400" : "text-gray-300"}`}>{c.user}</span>
                            <span className="text-xs text-gray-600">{c.time}</span>
                          </div>
                          <p className="text-xs text-gray-400 break-words">{c.msg}</p>
                        </div>
                      </div>
                    ))
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* 채팅 입력 */}
                <div className="border-t border-gray-800 p-3 shrink-0">
                  {broadcast.status === "live" ? (
                    isLoggedIn ? (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && sendChat()}
                          placeholder="채팅 입력..."
                          className="flex-1 rounded-xl border border-gray-700 bg-gray-800 px-3 py-2 text-xs text-white placeholder:text-gray-600 focus:border-accent-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={sendChat}
                          className="rounded-xl bg-accent-400 px-3 py-2 text-xs font-bold text-black hover:bg-accent-500 transition"
                        >
                          전송
                        </button>
                      </div>
                    ) : (
                      <Link href="/login" className="block w-full rounded-xl border border-gray-700 py-2 text-center text-xs text-gray-500 hover:border-accent-400/50 hover:text-accent-400 transition">
                        로그인 후 채팅에 참여하세요
                      </Link>
                    )
                  ) : (
                    <p className="text-center text-xs text-gray-600">
                      {broadcast.status === "scheduled" ? "방송 시작 전" : "방송이 종료되었습니다"}
                    </p>
                  )}
                </div>
              </div>

              {/* 데스크톱용 상품 목록 */}
              {products.length > 0 && (
                <div className="hidden lg:block rounded-2xl border border-gray-800 bg-gray-900 overflow-hidden">
                  <div className="flex items-center gap-2 border-b border-gray-800 px-4 py-3">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-accent-400">
                      <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/>
                    </svg>
                    <h2 className="text-sm font-bold text-white">방송 상품 ({products.length})</h2>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-gray-800 custom-scrollbar">
                    {products.map((product) => (
                      <ProductCard key={product.id} product={product} onBuy={() => setPurchaseTarget(product)} />
                    ))}
                  </div>
                </div>
              )}

              {products.length === 0 && (
                <div className="hidden lg:flex items-center justify-center rounded-2xl border border-gray-800 bg-gray-900 py-10">
                  <p className="text-xs text-gray-600">등록된 상품이 없습니다.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 구매 모달 */}
      {purchaseTarget && (
        <PurchaseModal
          product={purchaseTarget}
          isLoggedIn={isLoggedIn}
          onClose={() => setPurchaseTarget(null)}
        />
      )}
    </div>
  );
}

// ─── 상품 카드 ────────────────────────────────────────────────────────────────
function ProductCard({ product, onBuy }: { product: Product; onBuy: () => void }) {
  const discount = product.retail_price > product.price
    ? Math.round((1 - product.price / product.retail_price) * 100)
    : 0;

  return (
    <div className="flex gap-3 p-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={product.main_image_url} alt={product.name}
        className="h-16 w-16 rounded-xl object-cover shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-white line-clamp-2 leading-snug">{product.name}</p>
        <p className="mt-0.5 text-xs text-gray-500 line-clamp-1">{product.summary}</p>
        <div className="mt-1.5 flex items-center gap-2">
          {discount > 0 && (
            <span className="text-xs font-bold text-red-400">{discount}%</span>
          )}
          {product.retail_price > product.price && (
            <span className="text-xs text-gray-600 line-through">{product.retail_price.toLocaleString()}원</span>
          )}
          <span className="text-sm font-bold text-accent-400">{product.price.toLocaleString()}원</span>
        </div>
        <button
          type="button"
          onClick={onBuy}
          className="mt-2 w-full rounded-lg bg-accent-400 py-1.5 text-xs font-bold text-black hover:bg-accent-500 transition"
        >
          구매하기
        </button>
      </div>
    </div>
  );
}
