import Link from "next/link";
import { ArrowUpRight, ChevronRight, Plus } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { roleHome } from "@/lib/routes";
import { Brand } from "@/components/brand";
import { BuildingTheme, RoomArtwork } from "@/components/layout/building-theme";
import { floors } from "@/app/tower-data";
import "./guide.css";

type Content = React.ReactNode;
const guides = [
  ["/partner", "파트너 라운지"], ["/revenue/ai-video", "AI 영상 제작"],
  ["/revenue/distribution", "숏폼 캠페인"], ["/revenue/shorts-commerce", "쇼츠 커머스"],
  ["/revenue/referral", "친구 초대"], ["/video-request", "맞춤 영상 의뢰"],
];

export async function Guide({ path, children }: { path: string; children: Content }) {
  const user = await getCurrentUser();
  const join = path === "/video-request" ? "/signup?role=buyer" : "/signup";
  return (
    <BuildingTheme theme={getDb().settings.tower?.theme} className="guide">
      <header>
        <div className="guide-wrap">
          <Link href="/" className="guide-brand"><Brand /></Link>
          <nav aria-label="서비스 메뉴">
            <Link href="/">홈</Link><Link href="/shorts-market">숏폼 마켓</Link>
            <Link href="/live-market">라이브 마켓</Link><Link href="/video-request">맞춤 영상 의뢰</Link>
            <Link href="/#income">이용 가이드</Link>
          </nav>
          {user ? <Link href={roleHome(user.role)} className="guide-sign">내 공간</Link> :
            <><Link href="/login">로그인</Link><Link href={join} className="guide-sign">회원가입</Link></>}
        </div>
      </header>
      <main className="guide-wrap">
        <nav aria-label="서비스 안내" className="guide-tabs">
          {guides.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</Link>)}
        </nav>
        {children}
      </main>
      <footer className="guide-wrap">
        <Link href="/" className="guide-brand"><Brand /></Link>
        <Link href="/#income">전체 가이드</Link>
        <Link href="/terms">이용약관</Link>
        <Link href={join}>회원가입</Link>
      </footer>
    </BuildingTheme>
  );
}

export function Intro({ floor, title, accent, description, children, label }: {
  floor: number; title: string; accent: string; description: string; children: Content; label?: string;
}) {
  const room = floors[floors.length - floor];
  return (
    <section className="guide-hero">
      <div>
        <span className="guide-floor"><b>{floor}F</b>{label ?? room.name}</span>
        <h1>{title}<br /><em>{accent}</em></h1>
        <p>{description}</p>
        <div className="guide-actions">{children}</div>
      </div>
      <div className="guide-photo"><RoomArtwork room={room.image} /></div>
    </section>
  );
}

export async function Start({ href, children }: { href: string; children: Content }) {
  const user = await getCurrentUser();
  return <Link href={user?.role === "creator" ? href : "/signup"} className="guide-btn">
    {user?.role === "creator" ? children : "크리에이터 가입"} <ArrowUpRight size={17} />
  </Link>;
}

export function Section({ title, id, hint, children }: { title: string; id?: string; hint?: string; children: Content }) {
  return (
    <section className="guide-section" id={id}>
      <h2>{title}</h2>
      {hint && <p>{hint}</p>}
      {children}
    </section>
  );
}

export function Steps({ steps, id, title }: {
  steps: {title: string; desc: string}[]; id?: string; title: string;
}) {
  return (
    <Section id={id} title={title}>
      <ol className="guide-steps">
        {steps.map((item, index) => (
          <li key={item.title}>
            <div><b>{String(index + 1).padStart(2, "0")}</b>{index < steps.length - 1 && <ChevronRight size={17} />}</div>
            <h3>{item.title}</h3><p>{item.desc}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}

export function Questions({ items }: {items: {q: string; a: string}[]}) {
  return (
    <Section title="자주 묻는 질문">
      <div className="guide-faq">
        {items.map(({ q, a }) => <details key={q}>
          <summary>{q}<Plus size={20} /></summary><p>{a}</p>
        </details>)}
      </div>
    </Section>
  );
}

export function Comparison({ labels, rows }: { labels: string[]; rows: string[][] }) {
  return (
    <div className="guide-table" tabIndex={0}>
      <table>
        <thead><tr>{labels.map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{rows.map(([name, ...cells]) => <tr key={name}>
          <th scope="row">{name}</th>{cells.map((cell, i) => <td key={labels[i+1]}>{cell}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
  );
}

export function NextGuide({ title, children }: {title: string; children: Content}) {
  return <section className="guide-next"><h2>{title}</h2><div className="guide-actions">{children}</div></section>;
}
