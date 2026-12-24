import Link from "next/link";
import { AccountCard } from "@/components/layout/account-card";
import { WithdrawForm } from "./withdraw-form";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { forfeited, withdrawalBlocks } from "@/lib/withdrawal";
import s from "../auth.module.css";

export const metadata = { title: "회원 탈퇴" };
export const dynamic = "force-dynamic";

export default async function WithdrawPage() {
  const user = await requireUser();
  const db = getDb();
  const blocks = user.password_hash ? withdrawalBlocks(db, user) : ["테스트 계정은 탈퇴할 수 없습니다."];
  const lost = forfeited(db, user);
  const back = user.role === "admin" ? "/admin" : user.role === "buyer" ? "/buyer/settings" : user.is_partner ? "/creator/settings" : "/partner";
  return (
    <AccountCard>
      <h1>회원 탈퇴</h1>
      {blocks.length > 0 ? (
        <div role="status" className="rounded-xl bg-amber-50 p-4 text-sm leading-6 text-amber-900">
          <p className="font-bold">지금은 탈퇴할 수 없습니다.</p>
          <ul className="mt-2 list-disc space-y-1 break-keep pl-5">{blocks.map((text) => <li key={text}>{text}</li>)}</ul>
        </div>
      ) : (
        <>
          <ul className="mb-5 list-disc space-y-1 break-keep pl-5 text-sm leading-6 text-gray-600">
            <li>탈퇴하면 바로 로그아웃되고 이 계정으로 다시 로그인할 수 없습니다.</li>
            <li>{user.role === "buyer" ? "구매한 영상을 더 이상 열거나 내려받을 수 없습니다." : "등록한 영상과 방송, 상품 페이지가 마켓에서 내려갑니다."}</li>
            {user.is_partner && <li>파트너 멤버십 이용 자격이 끝납니다.</li>}
            {lost && <li><b className="text-red-700">{lost}이 사라집니다.</b></li>}
            <li>거래와 정산 기록은 분쟁 확인을 위해 보관합니다.</li>
          </ul>
          <WithdrawForm />
        </>
      )}
      <p className={s.link}><Link href={back}>돌아가기</Link></p>
    </AccountCard>
  );
}
