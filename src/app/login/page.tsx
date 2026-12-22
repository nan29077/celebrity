import Link from "next/link";
import { Clapperboard, ShoppingBag, Megaphone, Building2, ShieldCheck, ArrowUpRight } from "lucide-react";
import { Brand } from "@/components/brand";
import { demoLoginAction } from "@/lib/actions/auth-actions";
import { canUseDemo, accounts } from "@/lib/demo";
import { LoginForm } from "./login-form";
import s from "../auth.module.css";

export const metadata = { title: "로그인" };
const icons = { creator: Clapperboard, buyer: ShoppingBag, advertiser: Megaphone, agency: Building2, admin: ShieldCheck };

export default function LoginPage({ searchParams }: { searchParams: { error?: string } }) {
  return (
    <main className={s.backdrop}>
      <div className={s.card}>
        <Link href="/" className={s.logo}><Brand /></Link>
        <h1>로그인</h1>
        <LoginForm />
        <p className={s.link}>처음 오셨나요? <Link href="/signup">회원가입</Link></p>
        {canUseDemo() && (
          <section className={s.demo}>
            <h2>계정별 테스트 로그인 <span>로컬 전용</span></h2>
            {searchParams.error === "demo" && <p role="alert">테스트 계정 상태를 확인해 주세요.</p>}
            <form action={demoLoginAction}>
              {accounts.map(({ id, title }) => {
                const Icon = icons[id];
                return <button key={id} type="submit" name="account" value={id}><Icon size={19}/>{title}<ArrowUpRight size={15} /></button>;
              })}
            </form>
          </section>
        )}
      </div>
    </main>
  );
}
