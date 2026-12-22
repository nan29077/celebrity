import Link from "next/link";
import { ArrowRight, Clapperboard, Radio } from "lucide-react";
import { BuildingTheme, RoomArtwork } from "@/components/layout/building-theme";
import { PublicHeader } from "@/components/layout/public-header";
import { roleHome } from "@/lib/routes";
import type { Role } from "@/lib/schema";
import "./market.css";

type Market = "shorts" | "live";

export function MarketShell({ theme, role, room, children }: {
  theme?: string;
  role?: Role;
  room?: boolean;
  children: React.ReactNode;
}) {
  return (
    <BuildingTheme theme={theme} className={room ? "market market-room" : "market"}>
      <PublicHeader home={role ? roleHome(role) : null} join="/signup?role=buyer" />
      {children}
    </BuildingTheme>
  );
}

export function MarketHero({ market, children }: { market: Market; children?: React.ReactNode }) {
  const live = market === "live";
  return (
    <section className="market-hero">
      <div className="market-copy">
        <div className="market-kicker">{live ? "7F　LIVE MARKET" : "3F　SHORTS MARKET"}</div>
        <h1>{live ? "라이브" : "숏폼"} <em>마켓</em></h1>
        <p>{live ? "크리에이터의 방송을 보며 소개하는 상품을 만나보세요." : "브랜드에 어울리는 숏폼 영상을 찾아보세요."}</p>
        {children}
      </div>
      <div className="market-art"><RoomArtwork room={live ? "studio" : "commerce"} /></div>
    </section>
  );
}

export function MarketEmpty({ market, role }: { market: Market; role?: Role }) {
  const live = market === "live";
  const Icon = live ? Radio : Clapperboard;
  const [href, label] = role === "creator"
    ? live ? ["/creator/live-commerce/new", "방송 등록하기"] : ["/creator/shorts-market/new", "숏폼 등록하기"]
    : live ? ["/shorts-market", "숏폼 마켓 둘러보기"]
      : role === "buyer" ? ["/buyer/custom-requests/new", "맞춤 영상 의뢰하기"] : ["/live-market", "라이브 마켓 둘러보기"];

  return (
    <section className="market-empty">
      <span><Icon size={28} /></span>
      <div>
        <h2>{live ? "첫 방송을 기다리고 있어요" : "첫 숏폼을 기다리고 있어요"}</h2>
        <p>{live ? "방송이 등록되면 이곳에서 예정된 라이브와 소개 상품을 볼 수 있어요." : "크리에이터가 등록한 영상은 심사를 마치면 이곳에 공개돼요."}</p>
      </div>
      <Link className="brand-primary" href={href}>{label}<ArrowRight size={17} /></Link>
    </section>
  );
}
