"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useLiveRoom } from "@/components/use-live-room";

// ─── 링크 복사 버튼 ────────────────────────────────────────────────────────
export function CopyButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    const full = `${window.location.origin}${url}`;
    navigator.clipboard.writeText(full).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };
  return (
    <button
      type="button"
      onClick={handleCopy}
      className="flex items-center gap-1.5 rounded-lg bg-gray-50 px-3 py-1.5 text-xs font-medium text-gray-500 hover:bg-gray-50 transition"
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
      </svg>
      {copied ? "복사됨!" : "링크 복사"}
    </button>
  );
}

// ─── 공유 버튼 ─────────────────────────────────────────────────────────────
/** 휴대폰에서는 카카오톡 등 설치된 앱으로 공유하고, 공유 창이 없는 브라우저에서는 링크를 복사한다. */
export function ShareButton({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const handleShare = async () => {
    const full = `${window.location.origin}${url}`;
    if (navigator.share) return void navigator.share({ title, url: full }).catch(() => undefined);
    await navigator.clipboard.writeText(full);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      type="button"
      onClick={handleShare}
      className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition hover:opacity-80"
      style={{ background: "#FEE500", color: "#191919" }}
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 3C6.477 3 2 6.477 2 10.667c0 2.711 1.68 5.09 4.2 6.472l-1.062 4.002c-.094.355.38.629.666.393L10.87 18.9c.371.05.75.077 1.13.077 5.523 0 10-3.477 10-7.41C22 6.477 17.523 3 12 3z" />
      </svg>
      {copied ? "링크 복사됨" : "카카오톡 등 공유"}
    </button>
  );
}

// ─── 채팅 관리 모달 ────────────────────────────────────────────────────────
export function ChatModalButton(props: { broadcastId: string; broadcastTitle: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-medium text-gray-500 hover:bg-gray-50 transition"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
        </svg>
        채팅 관리
      </button>

      {open && <ChatModal {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function ChatModal({ broadcastId, broadcastTitle, onClose }: { broadcastId: string; broadcastTitle: string; onClose: () => void }) {
  const room = useLiveRoom(broadcastId, "live");
  const [text, setText] = useState("");
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { list.current?.scrollTo(0, list.current.scrollHeight); }, [room.messages.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const value = text.trim();
    if (value && await room.send(value)) setText("");
  }

  return (
    <div role="dialog" aria-label="채팅 관리" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-gray-900">채팅 관리</h3>
            <p className="mt-0.5 truncate text-xs text-gray-500">{broadcastTitle} · {room.watching.toLocaleString()}명 시청 중</p>
          </div>
          <button type="button" aria-label="닫기" onClick={onClose} className="p-1 text-gray-500 hover:text-gray-900"><X size={16} /></button>
        </div>
        <div ref={list} className="h-64 space-y-3 overflow-y-auto p-4">
          {room.messages.length === 0 && <p className="py-20 text-center text-xs text-gray-500">아직 채팅이 없습니다.</p>}
          {room.messages.map((m) => (
            <div key={m.id} className="text-xs">
              <div className="flex items-baseline gap-2">
                <span className={`font-semibold ${m.host ? "text-accent-700" : "text-gray-700"}`}>{m.name}{m.host && " (방송자)"}</span>
                <span className="text-gray-500">{new Date(m.at).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}</span>
                <button type="button" onClick={() => room.remove(m.id)} className="ml-auto shrink-0 text-gray-500 hover:text-red-700">삭제</button>
              </div>
              <p className="mt-0.5 break-words text-gray-600">{m.text}</p>
            </div>
          ))}
        </div>
        <form onSubmit={send} className="border-t border-gray-200 px-4 py-3">
          {room.error && <p role="alert" className="mb-2 text-xs text-red-700">{room.error}</p>}
          <div className="flex gap-2">
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} placeholder="채팅 입력..." aria-label="채팅"
              className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-900 placeholder:text-gray-600 focus:border-accent-400 focus:outline-none" />
            <button className="shrink-0 rounded-xl bg-accent-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-accent-700">보내기</button>
          </div>
        </form>
      </div>
    </div>
  );
}
