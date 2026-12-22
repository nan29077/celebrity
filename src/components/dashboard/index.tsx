import Link from "next/link";
import { ArrowUpRight, ChevronRight, type LucideIcon } from "lucide-react";
import { Banner, Timeline } from "./interactive";
import "./dashboard.css";

type Action = [string, string];

export function Welcome({ room, label, title, description, primary, secondary }: {
  room: "studio" | "commerce" | "consult" | "sellers" | "about";
  label: string;
  title: string;
  description: React.ReactNode;
  primary: Action;
  secondary: Action;
}) {
  return (
    <Banner room={room}>
      <div className="dash-eyebrow"><img src="/favicon.svg" alt="" width="21" height="21" />{label}</div>
      <h1>{title}</h1>
      <p>{description}</p>
      <div className="dash-actions">
        <Link href={primary[1]}>{primary[0]} <ArrowUpRight size={16} /></Link>
        <Link href={secondary[1]}>{secondary[0]}</Link>
      </div>
    </Banner>
  );
}

export function Metrics({ items }: { items: [LucideIcon, string, string, string][] }) {
  return (
    <div className="dash-metrics">
      {items.map(([Icon, label, value, href]) => (
        <Link key={label} href={href}>
          <span><i><Icon size={19} /></i>{label}<ChevronRight size={15} /></span>
          <strong>{value}</strong>
        </Link>
      ))}
    </div>
  );
}

export function Trend({ title, rows, unit, initialDays }: {
  title: string;
  rows: { created_at: string; amount: number }[];
  unit: string;
  initialDays?: number;
}) {
  // 한국 시간으로 일별 합계만 전달한다.
  const day = (time: number) => Math.floor((time + 9 * 3600000) / 86400000);
  const today = day(Date.now());
  const values = Array<number>(90).fill(0);
  for (const row of rows) {
    const index = 89 - (today - day(Date.parse(row.created_at)));
    if (index >= 0 && index < 90) values[index] += row.amount;
  }
  return <Timeline initialDays={initialDays} title={title} unit={unit} values={values} today={today} />;
}

export function Breakdown({ title, href, total, data }: {
  title: string;
  href: string;
  total: number;
  data: [string, number][];
}) {
  const rest = total - data.reduce((sum, [, n]) => sum + n, 0);
  const slices = rest > 0 ? [...data, ["기타", rest] as const] : data;
  const colors = ["#fa5380", "#ffb373", "#8e84ee", "#65bec2", "#cecbd5"];
  let offset = 0;
  const stops = slices.map(([, n], i) => {
    const start = offset;
    offset += total ? n / total * 100 : 0;
    return colors[i] + " " + start + "% " + offset + "%";
  });
  return (
    <section className="dash-panel">
      <h2>{title}<Link href={href}>전체 보기 <ChevronRight size={14} /></Link></h2>
      <div className="dash-split">
        <div className="dash-ring" style={{ background: total ? "conic-gradient(" + stops.join(",") + ")" : "#efedf2" }}>
          <div>전체<strong>{total.toLocaleString("ko-KR")}</strong></div>
        </div>
        <ul>{slices.map(([name, n], i) => (
          <li key={name}><i style={{background:colors[i]}} />{name}<strong>{n.toLocaleString("ko-KR")}</strong></li>
        ))}</ul>
      </div>
    </section>
  );
}

export function Shortcuts({ title, items }: {title: string; items: [string, string, string][]}) {
  return (
    <section className="dash-panel">
      <h2>{title}</h2>
      <div className="dash-shortcuts">
        {items.map(([label, value, href]) => (
          <Link key={label} href={href}>{label}<strong>{value}</strong><ChevronRight size={15} /></Link>
        ))}
      </div>
    </section>
  );
}
