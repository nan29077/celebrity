"use client";

import { useRef, useState } from "react";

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
      className="flex items-center gap-1.5 rounded-lg bg-gray-800 px-3 py-1.5 text-xs font-medium text-gray-300 hover:bg-gray-700 transition"
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
      </svg>
      {copied ? "복사됨!" : "링크 복사"}
    </button>
  );
}

// ─── 카카오 공유 버튼 ──────────────────────────────────────────────────────
export function KakaoShareButton({ url, title }: { url: string; title: string }) {
  const handleShare = () => {
    const full = `${window.location.origin}${url}`;
    const shareUrl = `https://sharer.kakao.com/talk/friends/picker/link?app_key=DEMO&link_ver=4.0&template_object=%7B%22object_type%22%3A%22text%22%2C%22text%22%3A%22${encodeURIComponent(title)}%22%2C%22link%22%3A%7B%22web_url%22%3A%22${encodeURIComponent(full)}%22%7D%7D`;
    window.open(shareUrl, "_blank", "noopener,noreferrer");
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
      카카오 공유
    </button>
  );
}

// ─── 채팅 관리 모달 ────────────────────────────────────────────────────────
const DUMMY_CHATS = [
  { id: 1, user: "나비사랑",    msg: "안녕하세요! 언제 방송 시작해요?",       time: "10:23" },
  { id: 2, user: "파란하늘77",  msg: "이 제품 사이즈가 어떻게 되나요?",       time: "10:24" },
  { id: 3, user: "구름위의달",  msg: "저도 궁금해요!",                         time: "10:24" },
  { id: 4, user: "봄날",        msg: "배송은 얼마나 걸려요?",                  time: "10:25" },
  { id: 5, user: "햇살가득",    msg: "써봤는데 진짜 좋아요! 추천합니다",       time: "10:25" },
  { id: 6, user: "달빛여행자",  msg: "재고 얼마나 남았나요?",                  time: "10:26" },
  { id: 7, user: "뭉게뭉게",    msg: "구매했어요! 잘 부탁드려요 ✨",           time: "10:27" },
];

export function ChatModalButton({ broadcastTitle }: { broadcastTitle: string }) {
  const [open, setOpen] = useState(false);
  const [chats, setChats] = useState(DUMMY_CHATS);
  const [chatInput, setChatInput] = useState("");
  const nextIdRef = useRef(DUMMY_CHATS.length + 1);

  const sendChat = () => {
    if (!chatInput.trim()) return;
    const now = new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
    setChats((prev) => [...prev, { id: nextIdRef.current++, user: "나 (크리에이터)", msg: chatInput.trim(), time: now }]);
    setChatInput("");
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 rounded-lg border border-gray-700 bg-gray-800 px-3 py-1.5 text-xs font-medium text-gray-300 hover:bg-gray-700 transition"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
        </svg>
        채팅 관리
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-gray-900 border border-gray-800 overflow-hidden shadow-2xl">
            {/* 헤더 */}
            <div className="flex items-center justify-between border-b border-gray-800 px-5 py-4">
              <div>
                <h3 className="font-bold text-white text-sm">채팅 관리</h3>
                <p className="text-xs text-gray-400 mt-0.5 truncate max-w-[200px]">{broadcastTitle}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="text-gray-500 hover:text-gray-300">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
            {/* 채팅 목록 */}
            <div className="h-64 overflow-y-auto p-4 space-y-3">
              {chats.map((c) => (
                <div key={c.id} className="flex items-start gap-2">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-400/20 text-xs font-bold text-accent-400">
                    {c.user[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="text-xs font-semibold text-gray-300">{c.user}</span>
                      <span className="text-xs text-gray-600">{c.time}</span>
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5">{c.msg}</p>
                  </div>
                </div>
              ))}
            </div>
            {/* 채팅 입력창 + 보내기 버튼 */}
            <div className="border-t border-gray-800 px-4 py-3">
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
                  className="flex shrink-0 items-center gap-1 rounded-xl bg-accent-400 px-3 py-2 text-xs font-bold text-black hover:bg-accent-500 transition"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="22" y1="2" x2="11" y2="13"/>
                    <polygon points="22 2 15 22 11 13 2 9 22 2"/>
                  </svg>
                  보내기
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
