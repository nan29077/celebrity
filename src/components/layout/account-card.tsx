import Link from "next/link";
import { Brand } from "@/components/brand";
import { BuildingTheme } from "./building-theme";
import s from "@/app/auth.module.css";

export function AccountCard({ children }: { children: React.ReactNode }) {
  return (
    <BuildingTheme className={s.backdrop}>
      <main className={s.card}>
        <Link href="/" className={s.logo}><Brand /></Link>
        {children}
      </main>
    </BuildingTheme>
  );
}
