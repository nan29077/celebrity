"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronRight, Heart, House, LogOut, Menu, MessageSquare, Search, X } from "lucide-react";
import { BuildingTheme, RoomArtwork } from "./building-theme";
import { Brand } from "@/components/brand";
import { NavIcon } from "@/components/icons";
import type { NavItem } from "@/lib/nav";
import { logoutAction } from "@/lib/actions/auth-actions";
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

export function AppShell({ theme, nav, userName, roleLabel, children }: {
  theme?: string;
  nav: NavItem[];
  userName: string;
  roleLabel: string;
  children: React.ReactNode;
}) {
  const room = nav[0].href.startsWith("/admin") ? "about" : nav[0].href.startsWith("/buyer") ? "commerce" : "studio";
  const pathname = usePathname();
  const section = pathname.split("/")[2];
  const drawer = useRef<HTMLDialogElement>(null);
  const finder = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const current = nav.filter(({ href }) => pathname === href || pathname.startsWith(href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0];
  const results = nav.filter(item => item.label.replaceAll(" ", "").toLowerCase().includes(query.replaceAll(" ", "").toLowerCase()));

  function close() {
    drawer.current?.close();
    finder.current?.close();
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
              <MenuIcon name={item.icon} />{item.label}
            </Link>
          </div>
        ))}
      </nav>
      <form action={logoutAction} className="ws-exit">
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
          <Link href="/" className="ws-home" aria-label="메인으로" title="메인으로"><House size={20} /></Link>
          <div className="ws-person"><b><RoomArtwork room={room} /></b><span>{userName}</span></div>
          <button className="ws-open" onClick={openMenu} aria-haspopup="dialog" aria-label="메뉴 열기"><Menu /></button>
        </header>
        <main className="ws-content">{children}</main>
      </div>
      <nav className="ws-tabs" aria-label="빠른 메뉴">
        {nav.filter((item, i) => !i || tabs[item.href]).map(item =>
          <Link key={item.href} href={item.href} aria-current={item === current ? "page" : undefined}>
            <MenuIcon name={item.icon} />{tabs[item.href] ?? "대시보드"}
          </Link>
        )}
        <button onClick={openMenu} aria-haspopup="dialog" aria-current={current && !tabs[current.href] && current !== nav[0] ? "location" : undefined}>
          <Menu size={20} />전체 메뉴
        </button>
      </nav>
      <dialog className="ws-drawer" aria-label="전체 메뉴" ref={drawer} onClick={e => { if (e.target === e.currentTarget) close(); }}>
        <div>{sidebar(true)}</div>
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
