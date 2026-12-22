"use client";

import { useState } from "react";
import { useBuilding } from "@/components/layout/building-theme";

export function Banner({ room, children }: { room: string; children: React.ReactNode }) {
  const chosen = useBuilding();
  const folder = "/building/" + chosen.id + "/";
  return (
    <section className="dash-hero" style={{backgroundColor:chosen.tint}}>
      <img className="dash-scene" src={folder + "wide.webp"} alt="" />
      <img className="dash-art" src={folder + room + ".webp"} alt="" />
      <div className="dash-copy">{children}</div>
    </section>
  );
}

export function Timeline({ title, values, today, unit, initialDays = 30 }: {
  title: string; values: number[]; today: number; unit: string; initialDays?: number;
}) {
  const [days, setDays] = useState(initialDays);
  const [active, setActive] = useState<number | null>(null);
  const format = (n: number) => n.toLocaleString("ko-KR") + unit;
  const date = (i: number) => new Date((today - days + i + 1) * 86400000).toISOString().slice(5,10).replace("-", ".");
  let total = 0;
  const sums = values.slice(-days).map(n => total += n);
  const x = (i: number) => 100 * i / (days - 1);
  const y = (i: number) => 96 - 88 * sums[i] / (total || 1);
  const line = sums.map((_, i) => i ? "H" + x(i) + "V" + y(i) : "M0 " + y(0)).join(" ");
  const point = active ?? days - 1;
  return (
    <section className="dash-panel dash-trend">
      <h2>{title}
        <span>{[7,30,90].map(n => (
          <button key={n} aria-pressed={days === n} onClick={() => { setDays(n); setActive(null); }}>{n}일</button>
        ))}</span>
      </h2>
      <div className="dash-total">{format(total)}<small>기간 누적</small></div>
      <div className="dash-plot">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="rose-fill" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#ff638c" stopOpacity=".24" />
              <stop offset="100%" stopColor="#ff638c" stopOpacity=".025" />
            </linearGradient>
          </defs>
          {[8, 52, 96].map(v => <path key={v} d={"M0 " + v + "H100"} stroke="#e9e6ed" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />)}
          <path d={line + "V100H0Z"} fill="url(#rose-fill)" />
          <path d={line} stroke="#f33972" strokeWidth="2.6" strokeLinejoin="round" vectorEffect="non-scaling-stroke" fill="none" />
        </svg>
        <i style={{left:x(point)+"%", top:y(point)+"%"}} />
        {active !== null && <output style={{left:"clamp(min(50%, 86px),"+x(point)+"%,max(50%, 100% - 86px))", bottom:(107-y(point))+"%"}}>
          {date(point)} · {format(sums[point])}
        </output>}
        <input aria-label={title + " 날짜별 누적 합계"} type="range" min={0} max={days-1} value={point}
          aria-valuetext={date(point) + " " + format(sums[point])}
          onChange={e => setActive(Number(e.target.value))}
          onPointerMove={e => {
            const box = e.currentTarget.getBoundingClientRect();
            setActive(Math.max(0,Math.min(days-1, Math.round((e.clientX-box.left)/box.width*(days-1)))));
          }}
          onFocus={() => setActive(point)} onBlur={() => setActive(null)}
          onPointerLeave={event => { if (event.pointerType === "mouse") setActive(null); }} />
      </div>
      <div className="dash-dates">{[0,1,2,3,4].map(i => <span key={i}>{date(Math.round(i*(days-1)/4))}</span>)}</div>
    </section>
  );
}
