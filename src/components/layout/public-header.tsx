"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronRight, Menu, X } from "lucide-react";
import { Brand } from "@/components/brand";
import { logoutAction } from "@/lib/actions/auth-actions";
import s from "./public-header.module.css";

const links = [
  ["/", "홈"],
  ["/shorts-market", "숏폼 마켓"],
  ["/live-market", "라이브 마켓"],
  ["/video-request", "맞춤 영상 의뢰"],
  ["/guide", "이용 가이드"],
];

export function PublicHeader({ home, join = "/signup" }: { home: string | null; join?: string }) {
  const path = usePathname();
  const current = path.startsWith("/live/") ? "/live-market"
    : path.startsWith("/shorts-market/") ? "/shorts-market"
    : path.startsWith("/revenue/") || path === "/partner" ? "/guide" : path;
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      if (!header.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [open]);

  return (
    <header ref={header} className={s.header} data-home={path === "/" ? "" : undefined} onKeyDown={e => {
      if (open && e.key === "Escape") {
        setOpen(false);
        menu.current?.focus();
      }
    }}>
      <Link href="/" className={s.logo} onClick={() => setOpen(false)}><Brand /></Link>
      <div className={s.account}>
        {home ? <><form action={logoutAction}><button>로그아웃</button></form><Link href={home}>내 공간</Link></> :
          <><Link href="/login">로그인</Link><Link href={join}>회원가입</Link></>}
        <button ref={menu} className={s.menu} aria-controls="tower-menu" aria-expanded={open}
          aria-label={open ? "메뉴 닫기" : "메뉴 열기"} onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>
      </div>
      <nav id="tower-menu" aria-label="주 메뉴" className={open ? s.open : ""} onClick={() => setOpen(false)}>
        {links.map(([url, label]) => (
          <Link key={url} href={url} aria-current={current === url ? "page" : undefined}>
            {label}{url === "/live-market" && <i />}<ChevronRight size={17} />
          </Link>
        ))}
      </nav>
    </header>
  );
}
