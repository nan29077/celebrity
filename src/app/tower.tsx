"use client";

import Link from "next/link";
import { useRef, useState, type CSSProperties } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Play, X } from "lucide-react";
import { BRAND_EN, BRAND_NAME } from "@/lib/brand";
import { PublicHeader } from "@/components/layout/public-header";
import type { AppSettings, ShortsMarketFooterSettings } from "@/lib/schema";
import { HomeLinks } from "./home-links";
import { floors, getTowerTheme, mobileTowers } from "./tower-data";
import s from "./tower.module.css";

function Sparkles() {
  return <svg aria-hidden="true" viewBox="0 0 52 48">
    <path fill="currentColor" d="M18 9c3.5 14 5 15.5 18 19-13 3.5-14.5 5-18 19C14.5 33 13 31.5 0 28c13-3.5 14.5-5 18-19Z" />
    <path fill="#ff9b8a" d="M39 0c2 8 3 9 11 11-8 2-9 3-11 11-2-8-3-9-11-11 8-2 9-3 11-11Z" />
  </svg>;
}

export function Tower({ home, announcement, config, business, children }: {
  home: string | null;
  announcement?: string | null;
  config?: AppSettings["tower"];
  business: ShortsMarketFooterSettings;
  children?: React.ReactNode;
}) {
  const [level, setLevel] = useState(7);
  const dialog = useRef<HTMLDialogElement>(null);
  const theme = getTowerTheme(config?.theme);
  const mobile = mobileTowers[theme.id] ?? mobileTowers.spring;
  const floor = floors[level];
  const info = config?.introductions[floor.image] ?? floor;
  const artwork = "/building/" + theme.id + "/";

  function showFloor(index: number) {
    setLevel(index);
    dialog.current?.showModal();
  }
  function stepFloor(step: number) {
    setLevel(index => (index + step + floors.length) % floors.length);
  }

  return (
    <div className={s.site} style={{ "--tint": theme.tint } as CSSProperties}>
      <PublicHeader home={home} />
      {announcement && <p className={s.announcement}>{announcement}</p>}
      <main>
        <section className={s.hero} aria-label={BRAND_NAME + " 빌딩"}
          style={{
            "--wide-center": theme.center + "%", "--facade": theme.width, "--exterior": theme.exterior,
            "--portrait-center": mobile.center + "%", "--portrait-width": mobile.exterior,
            "--wide": `url(${artwork}wide.webp)`, "--portrait": `url(${artwork}mobile.webp)`,
          } as CSSProperties}>
          <div className={s.intro}>
            <p className={s.kicker}>{BRAND_EN} TOWER</p>
            <h1>콘텐츠가<Sparkles /><br /><em>수익</em>이 되는 곳</h1>
            <p className={s.sub}>AI 영상 제작부터 숏폼 판매, 라이브 커머스까지.<br />크리에이터의 모든 활동을 한곳에서 시작하세요.</p>
            <div className={s.actions}>
              <Link href={home ?? "/signup"} className={s.primary}>{home ? "내 공간으로" : "지금 시작하기"}<ArrowRight size={19} /></Link>
              <button onClick={() => showFloor(7)} className={s.tour}><Play size={15} fill="currentColor" />빌딩 투어</button>
            </div>
          </div>
          <div className={s.scene}>
            <picture>
              <source media="(max-aspect-ratio: 4/5)" srcSet={artwork + "mobile.webp"} />
              <img className={s.landscape} src={artwork + "wide.webp"} alt={theme.name + " 테마의 " + BRAND_NAME + " 빌딩"} />
            </picture>
            <div role="group" aria-label="층별 서비스 소개">
              {floors.map((f, i) => (
                <button key={f.image} className={s.floor}
                  style={{ "--level": theme.levels[i] + "%", "--portrait-level": mobile.levels[i] + "%" } as CSSProperties}
                  onClick={() => showFloor(i)} aria-haspopup="dialog">
                  <span className={s.room} />
                  <span className={s.line} />
                  <span className={s.sign}><b>{8-i}F</b>{f.name}<ChevronRight size={16} strokeWidth={2} /></span>
                </button>
              ))}
            </div>
          </div>
        </section>
        {children}
      </main>
      <HomeLinks business={business} />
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
