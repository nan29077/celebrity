"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { LiveMessage } from "@/lib/live-room";
import type { LiveBroadcastStatus } from "@/lib/schema";

/** 라이브 채팅과 시청자 수를 몇 초마다 새로 받는다. */
export function useLiveRoom(broadcastId: string, initial: LiveBroadcastStatus) {
  const [messages, setMessages] = useState<LiveMessage[]>([]);
  const [room, setRoom] = useState({ status: initial, watching: 0, total: 0 });
  const [error, setError] = useState("");
  const last = useRef(0);
  const queue = useRef(Promise.resolve());
  const url = `/api/live/${broadcastId}/room`;

  // 같은 글을 두 번 받지 않도록 앞선 요청이 끝난 뒤에 받는다.
  const load = useCallback(() => queue.current = queue.current.then(async () => {
    try {
      const res = await fetch(`${url}?after=${last.current}&viewer=${guestId()}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      last.current = data.messages.at(-1)?.id ?? last.current;
      setMessages((prev) => [...prev, ...data.messages].filter((m) => !data.deleted.includes(m.id)).slice(-200));
      setRoom({ status: data.status, watching: data.watching, total: data.total });
    } catch {
      // 연결이 끊기면 다음 차례에 다시 받는다.
    }
  }), [url]);

  useEffect(() => {
    void load();
    if (room.status === "ended") return;
    const timer = setInterval(load, room.status === "live" ? 3000 : 10_000);
    return () => clearInterval(timer);
  }, [load, room.status]);

  /** 보냈으면 true. 실패하면 이유를 error에 둔다. */
  const send = async (text: string): Promise<boolean> => {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) }).catch(() => null);
    setError(res?.ok ? "" : (await res?.json().catch(() => null))?.error ?? "채팅을 보내지 못했습니다.");
    if (res?.ok) await load();
    return !!res?.ok;
  };
  const remove = async (id: number) => {
    await fetch(`${url}?message=${id}`, { method: "DELETE" }).catch(() => null);
    await load();
  };
  return { messages, error, send, remove, ...room };
}

/** 로그인하지 않은 시청자를 한 번만 세기 위한 무작위 값 */
let memory = "";
function guestId(): string {
  try {
    const saved = localStorage.getItem("celebrity_viewer");
    if (saved) return saved;
  } catch { /* 저장소를 쓸 수 없으면 이 화면에서만 쓴다. */ }
  if (!memory) {
    memory = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
    try { localStorage.setItem("celebrity_viewer", memory); } catch { /* 위와 같음 */ }
  }
  return memory;
}
