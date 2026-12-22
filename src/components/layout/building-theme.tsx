"use client";

import { createContext, useContext, useEffect, useState, type CSSProperties } from "react";
import { themes } from "@/app/tower-data";

const Building = createContext(themes[0]);
export const useBuilding = () => useContext(Building);

export function BuildingTheme({ theme, className, children, room }: {
  theme?: string; className: string; children: React.ReactNode; room?: string;
}) {
  const [id, setId] = useState(theme);
  useEffect(() => {
    try { setId(localStorage.getItem("celebrity.tower.theme") || theme); } catch {}
  }, [theme]);
  const chosen = themes.find(t => t.id === id) ?? themes[0];
  const style = {
    "--building-bg": "url(/building/" + chosen.id + "/wide.webp)",
    "--building-tint": chosen.tint,
    "--room-art": room ? `url(/building/${chosen.id}/${room}.webp)` : undefined,
  } as CSSProperties;
  return (
    <Building.Provider value={chosen}>
      <div className={className} style={style}>{children}</div>
    </Building.Provider>
  );
}

export function RoomArtwork({ room }: { room: string }) {
  const chosen = useBuilding();
  return <img alt="" src={"/building/" + chosen.id + "/" + room + ".webp"} width={504} height={376} className="h-full w-full object-cover" />;
}
