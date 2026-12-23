"use client";

import Link from "next/link";
import { useRef } from "react";
import { ArrowUpRight, Check, X } from "lucide-react";
import { startPartnerPaymentAction } from "@/lib/actions/partner-actions";
import { SubmitButton } from "@/components/form";

interface Props {
  fee: number;
  /** 돈이 오가지 않는 테스트 결제인지 */
  mock: boolean;
  isLoggedIn: boolean;
  isCreator: boolean;
  isPartner: boolean;
}

export function PartnerApplyButton({ fee, mock, isLoggedIn, isCreator, isPartner }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  if (isPartner || !isCreator) {
    const [href, label] = isPartner ? ["/creator", "대시보드로 이동"] :
      isLoggedIn ? ["/signup?role=creator", "크리에이터 가입"] : ["/login", "로그인 후 신청하기"];
    return <Link className="guide-btn" href={href}>{label} <ArrowUpRight size={17}/></Link>;
  }
  return (
    <>
      <button className="guide-btn" onClick={() => dialog.current?.showModal()}>파트너 신청하기 <ArrowUpRight size={17}/></button>
      <dialog ref={dialog} aria-label="파트너 멤버십 신청"
        className="m-auto max-h-[92dvh] w-[min(92vw,440px)] overscroll-contain rounded-3xl bg-white p-4 sm:p-6 text-gray-900 backdrop:bg-black/40">
        <div className="flex items-center justify-between gap-4">
          <h3 className="!m-0">크레비오 파트너 신청</h3>
          <button className="-mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-accent-50" aria-label="닫기" onClick={() => dialog.current?.close()}><X /></button>
        </div>
        <div className="mt-5 rounded-2xl bg-accent-50 p-5 text-sm">
          크레비오 파트너 멤버십
          <strong className="my-1 block text-3xl font-extrabold text-accent-700">{fee.toLocaleString("ko-KR")}원</strong>
          부가세 포함 · 1회 결제
        </div>
        <ul className="my-5 space-y-3 text-sm">
          {["크리에이터 대시보드와 멤버십 마크", "파트너 캠페인 참여", "파트너 추천 수당 제도"].map(item => (
            <li key={item} className="flex items-center gap-2"><Check className="text-accent-600" size={17} />{item}</li>
          ))}
        </ul>
        <form action={startPartnerPaymentAction}>
          <SubmitButton className="w-full">결제하기</SubmitButton>
        </form>
        {mock && <p className="mt-3 text-center text-xs">테스트 환경이라 실제 금액이 청구되지 않습니다.</p>}
      </dialog>
    </>
  );
}
