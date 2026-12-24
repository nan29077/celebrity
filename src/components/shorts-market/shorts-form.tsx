"use client";

import { useActionState, useState } from "react";
import { OriginalFileInput } from "@/components/shorts-market/file-input";
import { submitShortsMarketAction } from "@/lib/actions/shorts-market-actions";
import { initialActionState, SubmitButton, keepInput } from "@/components/form";
import type { ShortsMarketItem } from "@/lib/schema";
import { Input, Textarea, Select, Label } from "@/components/ui";

const CATEGORIES = [
  "스포츠", "오락", "유머", "음악", "게임",
  "뷰티/패션", "푸드", "여행", "교육", "테크/IT",
  "반려동물", "자연/아웃도어",
];

const PRICE_OPTIONS = [
  { label: "3,000원", value: "3000" },
  { label: "5,000원", value: "5000" },
  { label: "8,000원", value: "8000" },
  { label: "10,000원", value: "10000" },
  { label: "15,000원", value: "15000" },
  { label: "20,000원", value: "20000" },
  { label: "30,000원", value: "30000" },
  { label: "50,000원", value: "50000" },
  ];

/** 숏폼 등록과 수정에 함께 쓴다. */
export function ShortsForm({ item }: { item?: ShortsMarketItem }) {
  const [state, action] = useActionState(submitShortsMarketAction, initialActionState);
  const [busy, setBusy] = useState(false);
  // 목록에 없는 가격으로 등록된 숏폼도 그대로 고칠 수 있게 한다.
  const prices = !item || PRICE_OPTIONS.some((o) => o.value === String(item.price)) ? PRICE_OPTIONS
    : [{ label: `${item.price.toLocaleString("ko-KR")}원`, value: String(item.price) }, ...PRICE_OPTIONS];

  return (
    <form action={action} ref={keepInput} className="ws-card flex flex-col gap-5 border border-gray-200 bg-white p-6">
      {item && <input type="hidden" name="edit_id" value={item.id} />}
      {item?.status === "approved" && <p className="rounded-xl bg-yellow-50 px-4 py-3 text-sm text-yellow-800">저장하면 다시 심사를 받으며, 승인될 때까지 마켓에서 보이지 않습니다.</p>}
      {/* 제목 */}
      <div>
        <Label htmlFor="title" required>제목</Label>
        <Input id="title" name="title" defaultValue={item?.title} placeholder="숏폼 영상 제목을 입력하세요" maxLength={100} required />
      </div>

      {/* 설명 (한 줄) */}
      <div>
        <Label htmlFor="description" required>한 줄 설명</Label>
        <Input id="description" name="description" defaultValue={item?.description} placeholder="카드에 표시될 짧은 설명 (200자 이내)" maxLength={200} required />
      </div>

      {/* 상세 설명 */}
      <div>
        <Label htmlFor="detail_description">상세 설명</Label>
        <Textarea
          id="detail_description"
          name="detail_description"
          defaultValue={item?.detail_description}
          placeholder="구매자에게 제공할 상세 정보를 입력하세요 (포함 파일, 활용 방법 등)"
          rows={4}
          maxLength={2000}
        />
      </div>

      {/* YouTube URL */}
      <div>
        <Label htmlFor="youtube_url" required={!item?.preview_url}>YouTube URL</Label>
        <Input
          id="youtube_url"
          name="youtube_url"
          type="url"
          defaultValue={item?.youtube_url}
          placeholder="https://youtube.com/shorts/... 또는 youtu.be/..."
          required={!item?.preview_url}
        />
        <p className="mt-1 text-xs text-gray-500">YouTube Shorts, 일반 동영상 링크 모두 지원합니다.</p>
      </div>

      {/* 원본 파일 */}
      <div>
        <Label required={!item?.original_file}>원본 영상 파일</Label>
        <OriginalFileInput onBusy={setBusy} />
        <p className="mt-1 text-xs text-gray-500">{item?.original_file ? "올려 둔 파일이 있습니다. 바꿀 때만 새로 고르세요." : "구매자가 내려받을 파일입니다. 원본이 없으면 등록할 수 없습니다."}</p>
      </div>

      {/* 카테고리 */}
      <div>
        <Label htmlFor="category" required>카테고리</Label>
        <Select id="category" name="category" required defaultValue={item?.category ?? ""}>
          <option value="">카테고리를 선택하세요</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </Select>
      </div>

      {/* 태그 */}
      <div>
        <Label htmlFor="tags">태그</Label>
        <Input
          id="tags"
          name="tags"
          defaultValue={item?.tags.join(" ")}
          placeholder="#바이럴 #댄스 #챌린지 (공백 또는 쉼표로 구분)"
        />
        <p className="mt-1 text-xs text-gray-500"># 없이 입력해도 자동으로 추가됩니다.</p>
      </div>

      {/* 가격 */}
      <div>
        <Label htmlFor="price" required>판매 가격</Label>
        <Select id="price" name="price" required defaultValue={item ? String(item.price) : ""}>
          <option value="">가격을 선택하세요</option>
          {prices.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </Select>
        <p className="mt-1 text-xs text-gray-500">3,000원부터 50,000원까지 고를 수 있습니다.</p>
      </div>

      {/* 에러 / 성공 메시지 */}
      {state.message && !state.ok && (
        <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {state.message}
        </div>
      )}
      {state.ok && (
        <div className="rounded-xl bg-green-50 px-4 py-3 text-sm text-green-700">
          {state.message ?? "등록 신청이 완료되었습니다!"}
        </div>
      )}

      <fieldset disabled={busy}><SubmitButton size="lg" className="w-full">{item ? "저장하고 심사 신청" : "등록 신청하기"}</SubmitButton></fieldset>
    </form>
  );
}
