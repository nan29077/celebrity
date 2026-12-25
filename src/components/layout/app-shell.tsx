"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bell, ChevronRight, Heart, House, LogOut, Menu, MessageSquare, Search, X } from "lucide-react";
import { BuildingTheme, RoomArtwork } from "./building-theme";
import { Brand } from "@/components/brand";
import { NavIcon } from "@/components/icons";
import type { NavItem } from "@/lib/nav";
import type { Alerts } from "@/lib/alerts";
import { ALERTS_EVENT } from "@/lib/alert-event";
import { formatStamp } from "@/lib/date";
import { usePaymentReview, useBeforeGateway, useFullReview } from "@/components/payment-review";
import "./workspace.css";

const tabs: Record<string, string> = {
  "/creator/shorts-market": "숏폼", "/creator/campaigns": "캠페인", "/creator/wallet": "수익",
  "/admin/campaigns/new": "광고 등록", "/admin/campaigns": "광고 검수", "/admin/members": "회원",
  "/buyer/purchases": "구매 영상", "/buyer/custom-requests": "제작 의뢰", "/buyer/wishlist": "찜",
};

// 같은 업무는 세 계정에서 같은 빌딩 층의 그림을 사용한다.
const rooms: Record<string, string> = {
  campaigns: "coupons", videos: "commerce", "shorts-market": "commerce", purchases: "commerce",
  "custom-requests": "consult", requests: "consult", inquiries: "consult", "ai-story": "stories",
  "live-commerce": "studio", "shorts-commerce": "sellers", products: "sellers",
  referrals: "rooftop", members: "rooftop", "service-payments": "consult", "service-payment": "consult",
};

function MenuIcon({ name }: { name: string }) {
  if (name === "IconHeart") return <Heart size={19} />;
  if (name === "IconMessageSquare") return <MessageSquare size={19} />;
  return <NavIcon name={name} size={19} />;
}

/** 처리할 일의 수 */
function Count({ n }: { n?: number }) {
  return n ? <span className="ws-count"><span className="sr-only">처리할 일 </span>{n > 99 ? "99+" : n}</span> : null;
}

export function AppShell({ theme, nav, alerts: initial, userName, roleLabel, children }: {
  theme?: string;
  nav: NavItem[];
  alerts: Alerts;
  userName: string;
  roleLabel: string;
  children: React.ReactNode;
}) {
  const admin = nav[0].href.startsWith("/admin");
  const room = nav[0].href.startsWith("/admin") ? "about" : nav[0].href.startsWith("/buyer") ? "commerce" : "studio";
  const pathname = usePathname();
  const section = pathname.split("/")[2];
  const review = usePaymentReview();
  const gateway = useBeforeGateway();
  const full = useFullReview();
  const drawer = useRef<HTMLDialogElement>(null);
  const finder = useRef<HTMLDialogElement>(null);
  const bell = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [alerts, setAlerts] = useState(initial);
  const current = nav.filter(({ href }) => pathname === href || pathname.startsWith(href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0];
  const results = nav.filter(item => item.label.replaceAll(" ", "").toLowerCase().includes(query.replaceAll(" ", "").toLowerCase()));

  function close() {
    drawer.current?.close();
    finder.current?.close();
    bell.current?.close();
  }
  function openMenu() {
    drawer.current?.showModal();
    drawer.current?.querySelector<HTMLElement>("[aria-current]")?.scrollIntoView({ block: "nearest" });
  }
  useEffect(() => {
    close();
    const active = document.querySelector<HTMLElement>(".ws-side a[aria-current]");
    const list = active?.closest(".ws-links");
    if (!active || !list) return;
    const { top, bottom } = active.getBoundingClientRect();
    const bounds = list.getBoundingClientRect();
    if (top < bounds.top || bottom > bounds.bottom) list.scrollTop += top - bounds.top - 70;
  }, [pathname]);
  // 서버 액션으로 화면이 새로 그려지면 레이아웃이 준 값을, 화면을 옮기거나 돌아오면 새로 받은 값을 쓴다.
  useEffect(() => setAlerts(initial), [initial]);
  useEffect(() => {
    let current = true;
    const refresh = async () => {
      if (document.visibilityState === "hidden") return;
      const res = await fetch("/api/alerts", { cache: "no-store" }).catch(() => null);
      const next = res?.ok ? await res.json().catch(() => null) as Alerts | null : null;
      if (current && next) setAlerts(next);
    };
    void refresh();
    const timer = setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    window.addEventListener(ALERTS_EVENT, refresh);
    return () => {
      current = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener(ALERTS_EVENT, refresh);
    };
  }, [pathname]);
  // 닫을 때 읽음으로 바꿔, 열어 둔 동안에는 새 알림을 구분할 수 있게 한다.
  function readAll() {
    if (admin || !alerts.unread) return;
    setAlerts((a) => ({ ...a, unread: 0, items: a.items.map((i) => ({ ...i, read: true })) }));
    void fetch("/api/alerts", { method: "POST", keepalive: true }).catch(() => undefined);
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        drawer.current?.close();
        finder.current?.showModal();
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);

  function sidebar(mobile: boolean) {
    return <>
      <div className="ws-logo">
        <Link href="/" onClick={close} aria-label="크레비오 홈"><Brand /></Link>
        {mobile && <button onClick={close} aria-label="메뉴 닫기"><X /></button>}
      </div>
      {mobile && <div className="ws-person"><b><RoomArtwork room={room} /></b><span>{userName}<small>{roleLabel}</small></span></div>}
      <nav aria-label="계정 메뉴" className="ws-links custom-scrollbar">
        {nav.map((item, index) => (
          <div key={item.href}>
            {!!index && item.group && item.group !== nav[index - 1]?.group && <p>{item.group}</p>}
            <Link href={item.href} aria-current={item === current ? "page" : undefined} onClick={close}>
              <MenuIcon name={item.icon} />{item.label}<Count n={alerts.counts[item.href]} />
            </Link>
          </div>
        ))}
      </nav>
      <form method="post" action="/api/logout" className="ws-exit">
        <button><LogOut size={18} />로그아웃</button>
      </form>
    </>;
  }

  return (
    <BuildingTheme theme={theme} room={rooms[section] ?? room} className="workspace">
      <aside className="ws-side">{sidebar(false)}</aside>
      <div className="min-w-0 flex-1">
        <header className="ws-head">
          <div className="ws-crumb"><Link href={nav[0].href}>{roleLabel}</Link><ChevronRight size={14} />{current?.label}</div>
          <Link href="/" className="ws-mobile-logo"><Brand /></Link>
          <button onClick={() => finder.current?.showModal()} className="ws-find" aria-label="메뉴 검색" aria-haspopup="dialog">
            <Search size={18} /><span>메뉴 검색</span><kbd>Ctrl K</kbd>
          </button>
          <button onClick={() => bell.current?.showModal()} className="ws-bell" aria-haspopup="dialog"
            aria-label={alerts.unread ? `알림 ${alerts.unread}건` : "알림"}>
            <Bell size={20} />{!!alerts.unread && <span className="ws-count">{alerts.unread > 99 ? "99+" : alerts.unread}</span>}
          </button>
          <Link href="/" className="ws-home" aria-label="메인으로" title="메인으로"><House size={20} /></Link>
          <div className="ws-person"><b><RoomArtwork room={room} /></b><span>{userName}</span></div>
          <button className="ws-open" onClick={openMenu} aria-haspopup="dialog" aria-label="메뉴 열기"><Menu /></button>
        </header>
        <main className="ws-content">
          {review && !gateway && !full && <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-center text-xs font-semibold text-amber-900">실제 청구, 배송 및 정산은 진행되지 않습니다.</p>}
          {children}
        </main>
      </div>
      <nav className="ws-tabs" aria-label="빠른 메뉴">
        {nav.filter((item, i) => !i || tabs[item.href]).map(item =>
          <Link key={item.href} href={item.href} aria-current={item === current ? "page" : undefined}>
            <MenuIcon name={item.icon} />{tabs[item.href] ?? "대시보드"}<Count n={alerts.counts[item.href]} />
          </Link>
        )}
        <button onClick={openMenu} aria-haspopup="dialog" aria-current={current && !tabs[current.href] && current !== nav[0] ? "location" : undefined}>
          <Menu size={20} />전체 메뉴
        </button>
      </nav>
      <dialog className="ws-drawer" aria-label="전체 메뉴" ref={drawer} onClick={e => { if (e.target === e.currentTarget) close(); }}>
        <div>{sidebar(true)}</div>
      </dialog>
      <dialog className="ws-dialog" aria-label="알림" ref={bell} onClose={readAll}
        onClick={e => { if (e.target === e.currentTarget) close(); }}>
        <div>
          <div className="ws-input">
            <Bell size={20} /><strong className="flex-1 text-base text-[var(--ink)]">{admin ? "처리할 일" : "알림"}</strong>
            <button onClick={close} aria-label="알림 닫기"><X size={20} /></button>
          </div>
          <nav className="ws-notices custom-scrollbar" aria-label={admin ? "처리할 일 목록" : "알림 목록"}>
            {alerts.items.map(item => (
              <Link href={item.href} key={item.id} onClick={close} data-new={!item.read || undefined}>
                <span>{item.text}</span>{item.created_at && <time dateTime={item.created_at}>{formatStamp(item.created_at)}</time>}
              </Link>
            ))}
            {!alerts.items.length && <div className="py-8 text-center text-sm text-gray-500">{admin ? "지금 처리할 일이 없습니다." : "아직 받은 알림이 없습니다."}</div>}
          </nav>
        </div>
      </dialog>
      <dialog className="ws-dialog" aria-label="메뉴 검색" ref={finder} onClose={() => setQuery("")}
        onClick={e => { if (e.target === e.currentTarget) close(); }}>
        <div>
          <div className="ws-input">
            <Search size={20} />
            <input placeholder="찾을 메뉴를 입력하세요" aria-label="메뉴 이름" value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) finder.current?.querySelector("a")?.click();
              }} />
            <button onClick={close} aria-label="검색 닫기"><X size={20} /></button>
          </div>
          <nav className="ws-links custom-scrollbar">
            {results.map(item => <Link href={item.href} key={item.href} onClick={close}><MenuIcon name={item.icon} />{item.label}</Link>)}
            {!results.length && <div className="py-8 text-center text-sm text-gray-500">일치하는 메뉴가 없습니다.</div>}
          </nav>
        </div>
      </dialog>
    </BuildingTheme>
  );
}
