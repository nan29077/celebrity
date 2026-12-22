"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowRight, ChevronLeft, ChevronRight, Check, Menu, Palette, Play, X, ArrowUpRight,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { logoutAction } from "@/lib/actions/auth-actions";
import type { AppSettings } from "@/lib/schema";
import { floors, themes } from "./tower-data";
import s from "./tower.module.css";

const themeKey = "celebrity.tower.theme";
const markets = [
  ["/shorts-market", "숏폼 마켓"],
  ["/live-market", "라이브 마켓"],
  ["/for-advertisers", "광고주 센터"],
];

function Header({ home }: { home: string | null }) {
  const [open, setOpen] = useState(false);
  return (
    <header className={s.header} onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}>
      <div className={s.bar}>
        <Link href="/" className={s.logo}><Brand /></Link>
        <nav id="tower-menu" aria-label="주 메뉴" className={open ? s.open : ""} onClick={() => setOpen(false)}>
          <Link href="/" aria-current="page">홈</Link>
          {markets.map(([url, label]) => <Link key={url} href={url}>{label}{url === "/live-market" && <i />}</Link>)}
          <a href="#income">이용 가이드</a>
        </nav>
        <div className={s.account}>
          {home ? <><form action={logoutAction}><button>로그아웃</button></form><Link href={home}>내 공간</Link></> :
            <><Link href="/login">로그인</Link><Link href="/signup">회원가입</Link></>}
          <button className={s.menu} aria-controls="tower-menu" aria-expanded={open} aria-label={open ? "메뉴 닫기" : "메뉴 열기"} onClick={() => setOpen(!open)}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}

function Sparkles() {
  return <svg aria-hidden="true" viewBox="0 0 52 48">
    <path fill="currentColor" d="M18 9c3.5 14 5 15.5 18 19-13 3.5-14.5 5-18 19C14.5 33 13 31.5 0 28c13-3.5 14.5-5 18-19Z" />
    <path fill="#ff9b8a" d="M39 0c2 8 3 9 11 11-8 2-9 3-11 11-2-8-3-9-11-11 8-2 9-3 11-11Z" />
  </svg>;
}

export function Tower({ home, announcement, config }: { home: string | null; announcement?: string | null; config?: AppSettings["tower"] }) {
  const [themeIndex, setThemeIndex] = useState(() => Math.max(0, themes.findIndex(t => t.id === config?.theme)));
  const [level, setLevel] = useState(7);
  const dialog = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const theme = themes[themeIndex];
  const floor = floors[level];
  const info = config?.introductions[floor.image] ?? floor;
  const artwork = "/building/" + theme.id + "/";

  function selectTheme(index: number) {
    const next = (index + themes.length) % themes.length;
    setThemeIndex(next);
    const list = strip.current;
    const item = list?.children[next] as HTMLElement | undefined;
    if (list && item) list.scrollLeft = item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2;
    try { localStorage.setItem(themeKey, themes[next].id); } catch {}
  }
  useEffect(() => {
    try {
      const saved = localStorage.getItem(themeKey);
      const found = themes.findIndex(t => t.id === saved);
      if (found >= 0) selectTheme(found);
    } catch {}
  }, []);

  function showFloor(index: number) {
    setLevel(index);
    dialog.current?.showModal();
  }
  function stepFloor(step: number) {
    setLevel(index => (index + step + floors.length) % floors.length);
  }

  return (
    <div className={s.site} style={{ "--tint": theme.tint } as CSSProperties}>
      <Header home={home} />
      {announcement && <p className={s.announcement}>{announcement}</p>}
      <main>
        <section className={s.hero} aria-label="셀러브리티 빌딩">
          <div className={s.intro}>
            <p className={s.kicker}>CELEBRITY TOWER</p>
            <h1>콘텐츠가<Sparkles /><br /><em>수익</em>이 되는 곳</h1>
            <p className={s.sub}>AI 영상 제작부터 숏폼 판매, 라이브 커머스까지.<br />크리에이터의 모든 활동을 한곳에서 시작하세요.</p>
            <div className={s.actions}>
              <Link href={home ?? "/signup"} className={s.primary}>{home ? "내 공간으로" : "지금 시작하기"}<ArrowRight size={19} /></Link>
              <button onClick={() => showFloor(7)} className={s.tour}><Play size={15} fill="currentColor" />빌딩 투어</button>
            </div>
          </div>
          <div className={s.scene} style={{ "--center": theme.center + "%", "--facade": theme.width } as CSSProperties}>
            <img className={s.landscape} src={artwork + "wide.webp"} alt={theme.name + " 테마의 셀러브리티 빌딩"} />
            <div className={s.haze} />
            <div role="group" aria-label="층별 서비스 소개">
              {floors.map((f, i) => (
                <button key={f.image} className={s.floor} style={{ top: theme.levels[i] + "%" }}
                  onClick={() => showFloor(i)} aria-haspopup="dialog">
                  <span className={s.room} />
                  <span className={s.line} />
                  <span className={s.sign}><b>{8-i}F</b>{f.name}<ChevronRight size={16} strokeWidth={2} /></span>
                </button>
              ))}
            </div>
          </div>
        </section>
        <section className={s.themes} aria-labelledby="theme-title">
          <div className={s.sectionHead}>
            <h2 id="theme-title"><Palette size={22} />빌딩 테마</h2>
            <div className={s.paging}>
              <span aria-live="polite"><b>{String(themeIndex + 1).padStart(2, "0")}</b> / 10</span>
              <button aria-label="이전 테마" onClick={() => selectTheme(themeIndex - 1)}><ChevronLeft size={17}/></button>
              <button aria-label="다음 테마" onClick={() => selectTheme(themeIndex + 1)}><ChevronRight size={17}/></button>
            </div>
          </div>
          <div ref={strip} className={s.strip}>
            {themes.map((item, index) => (
              <button key={item.id} onClick={() => selectTheme(index)} aria-pressed={index === themeIndex}>
                <span><img src={"/building/" + item.id + "/preview.webp"} alt="" width={440} height={248} />
                  {index === themeIndex && <i><Check size={13} strokeWidth={3.3} /></i>}
                </span>{item.name}
              </button>
            ))}
          </div>
        </section>
        <section className={s.guide} id="income">
          <div className={s.sectionHead}><h2>이용 가이드</h2><button onClick={() => showFloor(7)}>층별 안내 <ArrowUpRight size={16}/></button></div>
          <div className={s.links}>
            {[5, 4, 6, 8].map(n => {
              const guide = floors[8 - n];
              return <Link key={n} href={guide.href}><img loading="lazy" src={artwork + guide.image + ".webp"} width={504} height={376} alt="" />
                <span>{guide.name}<ArrowUpRight size={19}/></span></Link>;
            })}
          </div>
          <Link href="/revenue/referral" className={s.more}>추천인 제도 알아보기 <ChevronRight size={15}/></Link>
        </section>
      </main>
      <footer className={s.footer}>
        <Link href="/"><Brand /></Link><span>© Celebrity</span>
        <Link href="/terms">이용약관</Link><Link href="/for-advertisers">광고주 센터</Link>
      </footer>
      <dialog className={s.detail} ref={dialog} aria-labelledby="floor-title"
        onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}
        onKeyDown={e => {
          if (e.key === "ArrowUp" || e.key === "ArrowRight") stepFloor(-1);
          if (e.key === "ArrowDown" || e.key === "ArrowLeft") stepFloor(1);
        }}>
        <article>
          <button className={s.close} aria-label="닫기" onClick={() => dialog.current?.close()}><X size={21} /></button>
          <img src={artwork + floor.image + ".webp"} alt="" width={504} height={376} />
          <div className={s.info}>
            <div aria-live="polite">
              <p className={s.kicker}>{8-level}F　{floor.name}</p>
              <h2 id="floor-title">{info.title}</h2>
              <p>{info.text}</p>
            </div>
            <Link className={s.primary} href={level === 7 && home ? home : floor.href}>
              {level === 7 && home ? "내 공간으로" : floor.action} <ArrowRight size={18}/>
            </Link>
            <div className={s.steps}>
              <button onClick={() => stepFloor(1)}><ChevronLeft size={16} />{level === 7 ? "8층" : "아래층"}</button>
              <span>{8-level} / 8</span>
              <button onClick={() => stepFloor(-1)}>{level === 0 ? "1층" : "위층"}<ChevronRight size={16} /></button>
            </div>
          </div>
        </article>
      </dialog>
    </div>
  );
}
