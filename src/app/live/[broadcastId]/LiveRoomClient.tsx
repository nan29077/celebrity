"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowLeft, Clock, Eye, Maximize, MessageCircle, Minimize, MonitorOff, ShoppingBag, UserRound } from "lucide-react";
import { MediaImage } from "@/components/media-image";
import { Dialog } from "@/components/ui/dialog";
import { useRouter } from "next/navigation";
import { useLiveRoom } from "@/components/use-live-room";
import type { LiveBroadcast, Product } from "@/lib/schema";
import { LivePurchase, type LiveBuyer } from "./LivePurchase";
import "./live-room.css";

export default function LiveRoomClient({
  broadcast,
  products,
  embedUrl,
  isLoggedIn,
  buyer,
  canModerate,
}: {
  broadcast: LiveBroadcast;
  products: Product[];
  embedUrl: string;
  isLoggedIn: boolean;
  buyer: LiveBuyer | null;
  canModerate: boolean;
}) {
  const router = useRouter();
  const room = useLiveRoom(broadcast.id, broadcast.status);
  const chats = room.messages.map((m) => ({
    id: m.id,
    user: m.mine ? "나" : m.host ? `${m.name} (방송자)` : m.name,
    msg: m.text,
    time: new Date(m.at).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }),
  }));
  const viewerCount = room.watching;
  const [chatInput, setChatInput] = useState("");
  const [purchaseTarget, setPurchaseTarget] = useState<Product | null>(null);

  const live = broadcast.status === "live";
  const scheduled = broadcast.status === "scheduled";
  const messages = useRef<HTMLDivElement>(null);
  const followChat = useRef(true);
  const player = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [showProductSheet, setShowProductSheet] = useState(false);
  const [chatOverlay, setChatOverlay] = useState(false);

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === player.current);
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) setFullscreen(false);
    };
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("keydown", escape);
    };
  }, []);

  async function toggleFullscreen() {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (fullscreen) {
      setFullscreen(false);
    } else {
      try {
        await player.current?.requestFullscreen();
      } catch {
        // 전체 화면 API가 없는 모바일 브라우저는 화면 안에서 플레이어를 확장한다.
        setFullscreen(true);
      }
    }
  }

  // 크리에이터가 방송을 시작하거나 끝내면 화면을 새로 받는다.
  useEffect(() => {
    if (room.status !== broadcast.status) router.refresh();
  }, [room.status, broadcast.status, router]);

  const sendChat = async () => {
    const text = chatInput.trim();
    if (!text) return;
    followChat.current = true;
    setChatInput("");
    if (!await room.send(text)) setChatInput(current => current || text);
  };
  // 새 채팅이 와도 상품을 보거나 이전 대화를 읽는 사용자의 위치는 유지한다.
  useEffect(() => {
    if (messages.current && followChat.current) messages.current.scrollTop = messages.current.scrollHeight;
  }, [room.messages, fullscreen]);

  const composer = !live ? null : isLoggedIn ? (
    <form className="live-compose" onSubmit={event => {
      event.preventDefault();
      void sendChat();
    }}>
      <input aria-label="채팅 입력" placeholder="채팅 입력" enterKeyHint="send" maxLength={200} value={chatInput}
        onChange={event => setChatInput(event.target.value)}
        onKeyDown={event => { if (event.key === "Enter" && event.nativeEvent.isComposing) event.preventDefault(); }} />
      <button className="brand-primary" disabled={!chatInput.trim()}>전송</button>
    </form>
  ) : (
    <Link href="/login" className="live-login">로그인 후 채팅에 참여하세요</Link>
  );

  const productCards = products.map(product => (
    <ProductCard key={product.id} product={product} onBuy={() => setPurchaseTarget(product)} />
  ));

  return (
    <main className="live-stage">
      {/* 가로·세로 전환과 새 채팅 수신 중에도 같은 플레이어를 유지한다. */}
      <div className={fullscreen ? "live-player expanded" : "live-player"} ref={player}>
        <div className="live-video">
          {live ? (
            <iframe src={embedUrl} title={broadcast.title} allowFullScreen
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" />
          ) : (
            <div className="live-wait">
              {scheduled ? <Clock size={36} /> : <MonitorOff size={36} />}
              <p>{scheduled ? "방송 시작 전입니다" : "방송이 종료되었습니다"}</p>
            </div>
          )}
          {chatOverlay && !scheduled && (
            <div className="live-overlay" aria-hidden="true">
              {chats.slice(-12).map(c => (
                <div key={c.id}><b>{c.user}</b> {c.msg}</div>
              ))}
            </div>
          )}
        </div>

        <div className="live-controls">
          {!scheduled && (
            <button type="button" aria-pressed={chatOverlay} title="채팅 오버레이"
              onClick={() => setChatOverlay(value => !value)}>
              <MessageCircle size={17} />채팅 표시
            </button>
          )}
          {products.length > 0 && (
            <button type="button" onClick={() => setShowProductSheet(true)} aria-haspopup="dialog">
              <ShoppingBag size={17} />상품 {products.length}
            </button>
          )}
          <button type="button" onClick={toggleFullscreen} className="live-expand" title={fullscreen ? "전체화면 종료" : "전체보기"}>
            {fullscreen ? <Minimize size={19} /> : <Maximize size={19} />}
          </button>
        </div>
        {fullscreen && room.error && <p role="alert" className="px-3 text-sm text-red-700">{room.error}</p>}
        {fullscreen && composer}

        {showProductSheet && !purchaseTarget && (
          <Dialog className="sm:max-w-md" label={`방송 상품 (${products.length})`} onClose={() => setShowProductSheet(false)}>
            <div className="divide-y divide-gray-100">{productCards}</div>
          </Dialog>
        )}
        {purchaseTarget && (
          <LivePurchase key={purchaseTarget.id} broadcast={broadcast} product={purchaseTarget}
            isLoggedIn={isLoggedIn} buyer={buyer} onClose={() => setPurchaseTarget(null)} />
        )}
      </div>

      <div className="live-panels" hidden={fullscreen}>
        <section className="live-info">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Link href="/live-market" className="mr-auto flex min-h-11 items-center gap-1 font-semibold hover:text-accent-700">
              <ArrowLeft size={16} />라이브 마켓
            </Link>
            {live ? (
              <>
                <span className="rounded-full bg-accent-600 px-2 py-1 text-xs font-bold text-white">LIVE</span>
                <span className="flex items-center gap-1 text-gray-600"><Eye size={15} />{viewerCount.toLocaleString()}명 시청 중</span>
              </>
            ) : (
              <span className="rounded-full bg-accent-50 px-3 py-1 font-semibold text-accent-700">{scheduled ? "예정" : "종료"}</span>
            )}
          </div>
          <h1 className="my-2 text-xl font-extrabold leading-snug lg:text-2xl">{broadcast.title}</h1>
          {broadcast.description && <p className="text-sm leading-relaxed text-gray-600">{broadcast.description}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-gray-500">
            <UserRound size={15} />{broadcast.creator_name}<span>·</span>
            <time dateTime={broadcast.created_at}>{new Date(broadcast.created_at).toLocaleDateString("ko-KR")}</time>
          </div>
        </section>

        <section className="live-chat">
          <h2><MessageCircle size={19} />실시간 채팅{live && <span>{room.total}개 메시지</span>}</h2>
          <div className="live-messages custom-scrollbar" ref={messages} onScroll={({ currentTarget }) => {
            followChat.current = currentTarget.scrollHeight - currentTarget.scrollTop - currentTarget.clientHeight < 30;
          }}>
            {scheduled ? (
              <p className="py-5 text-center text-sm text-gray-600">방송이 시작되면 채팅에 참여할 수 있어요.</p>
            ) : !chats.length ? (
              <p className="py-5 text-center text-sm text-gray-600">{live ? "첫 채팅을 남겨 보세요." : "남겨진 채팅이 없습니다."}</p>
            ) : chats.map(c => (
              <div key={c.id} className="flex gap-2">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent-50 text-xs font-bold text-accent-700">{c.user[0]}</span>
                <div className="flex-1">
                  <strong className={c.user === "나" ? "text-accent-700" : ""}>{c.user}</strong>
                  <span className="ml-2 text-xs text-gray-500">{c.time}</span>
                  <p className="text-gray-600">{c.msg}</p>
                </div>
                {canModerate && (
                  <button type="button" onClick={() => room.remove(c.id)}
                    className="min-h-10 min-w-10 self-start text-xs text-gray-500 hover:text-red-700">삭제</button>
                )}
              </div>
            ))}
          </div>
          {room.error && <p role="alert" className="px-4 pb-2 text-sm text-red-700">{room.error}</p>}
          {!fullscreen && composer}
        </section>

        {products.length > 0 ? (
          <section className="live-products">
            <h2><ShoppingBag size={19} />방송 상품 <span>{products.length}개</span></h2>
            <div className="divide-y divide-gray-100 px-4">{productCards}</div>
          </section>
        ) : (
          <p className="py-4 text-center text-sm text-gray-600">등록된 상품이 없습니다.</p>
        )}
      </div>
    </main>
  );
}

function ProductCard({ product, onBuy }: { product: Product; onBuy: () => void }) {
  const discount = product.retail_price > product.price
    ? Math.round((1 - product.price / product.retail_price) * 100)
    : 0;

  return (
    <div className="flex gap-3 py-4">

      <MediaImage product src={product.main_image_url} alt={product.name}
        className="h-16 w-16 rounded-xl object-cover shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900 line-clamp-2 leading-snug">{product.name}</p>
        <p className="mt-0.5 text-xs text-gray-500 line-clamp-1">{product.summary}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          {discount > 0 && (
            <span className="text-xs font-bold text-red-600">{discount}%</span>
          )}
          {product.retail_price > product.price && (
            <span className="text-xs text-gray-600 line-through">{product.retail_price.toLocaleString()}원</span>
          )}
          <span className="text-sm font-bold text-accent-700">{product.price.toLocaleString()}원</span>
        </div>
        <button
          type="button"
          onClick={onBuy}
          aria-haspopup="dialog"
          className="brand-primary mt-3 w-full"
        >
          {product.stock > 0 ? "구매하기" : "품절"}
        </button>
      </div>
    </div>
  );
}
