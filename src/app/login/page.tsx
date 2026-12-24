import Link from "next/link";
import { Clapperboard, ShoppingBag, ShieldCheck } from "lucide-react";
import { AccountCard } from "@/components/layout/account-card";
import { demoLoginAction } from "@/lib/actions/auth-actions";
import { canUseDemo, accounts } from "@/lib/demo";
import { LoginForm } from "./login-form";
import s from "../auth.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "로그인" };
const icons = { creator: Clapperboard, buyer: ShoppingBag, admin: ShieldCheck };

export default async function LoginPage(props: { searchParams: Promise<{ error?: string; reset?: string; withdrawn?: string }> }) {
  const searchParams = await props.searchParams;
  return (
    <AccountCard>
      <h1>로그인</h1>
      {searchParams.reset && <p role="status" className="mb-4 rounded-xl bg-green-50 px-3 py-2 text-sm text-green-700">새 비밀번호를 저장했습니다. 다시 로그인해 주세요.</p>}
      {searchParams.withdrawn && <p role="status" className="mb-4 rounded-xl bg-green-50 px-3 py-2 text-sm text-green-700">탈퇴를 마쳤습니다. 그동안 이용해 주셔서 감사합니다.</p>}
      {await canUseDemo() && (
        <section className={s.demo}>
          <h2>계정별 테스트 로그인 <span>미리보기</span></h2>
          {searchParams.error === "demo" && <p role="alert">테스트 계정 상태를 확인해 주세요.</p>}
          <form action={demoLoginAction}>
            {accounts.map(({ id, title }) => {
              const Icon = icons[id];
              return <button key={id} type="submit" name="account" value={id}><Icon size={19}/>{title}</button>;
            })}
          </form>
        </section>
      )}
      <LoginForm />
      <p className={s.link}>비밀번호를 잊으셨나요? <Link href="/forgot-password">비밀번호 찾기</Link></p>
      <p className={s.link}>처음 오셨나요? <Link href="/signup">회원가입</Link></p>
    </AccountCard>
  );
}
