"use client";

import { useActionState, useState } from "react";
import { OriginalFileInput } from "@/components/shorts-market/file-input";
import { submitShortsMarketAction } from "@/lib/actions/shorts-market-actions";
import { initialActionState, SubmitButton, keepInput } from "@/components/form";
import { Input, Textarea, Select, Label } from "@/components/ui";
import Link from "next/link";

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
  { label: "직접 입력", value: "custom" },
];

function ArrowLeftIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 12H5M5 12l7-7M5 12l7 7"/>
    </svg>
  );
}

export default function CreatorShortsNewPage() {
  const [state, action] = useActionState(submitShortsMarketAction, initialActionState);
  const [busy, setBusy] = useState(false);

  return (
    <div>
      <div className="mx-auto max-w-xl">
        <div className="mb-6">
          <Link
            href="/creator/shorts-market"
            className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-accent-700"
          >
            <ArrowLeftIcon />내 숏폼 목록으로
          </Link>
          <h1 className="mt-4 text-2xl font-bold text-gray-900">숏폼 등록 신청</h1>
          <p className="mt-1 text-sm text-gray-500">
            관리자 심사 후 숏폼마켓에 노출됩니다.
          </p>
        </div>

        <form action={action} ref={keepInput} className="flex flex-col gap-5">
          {/* 제목 */}
          <div>
            <Label htmlFor="title" required>제목</Label>
            <Input id="title" name="title" placeholder="숏폼 영상 제목을 입력하세요" maxLength={100} required />
          </div>

          {/* 설명 (한 줄) */}
          <div>
            <Label htmlFor="description" required>한 줄 설명</Label>
            <Input id="description" name="description" placeholder="카드에 표시될 짧은 설명 (200자 이내)" maxLength={200} required />
          </div>

          {/* 상세 설명 */}
          <div>
            <Label htmlFor="detail_description">상세 설명</Label>
            <Textarea
              id="detail_description"
              name="detail_description"
              placeholder="구매자에게 제공할 상세 정보를 입력하세요 (포함 파일, 활용 방법 등)"
              rows={4}
              maxLength={2000}
            />
          </div>

          {/* YouTube URL */}
          <div>
            <Label htmlFor="youtube_url" required>YouTube URL</Label>
            <Input
              id="youtube_url"
              name="youtube_url"
              type="url"
              placeholder="https://youtube.com/shorts/... 또는 youtu.be/..."
              required
            />
            <p className="mt-1 text-xs text-gray-500">YouTube Shorts, 일반 동영상 링크 모두 지원합니다.</p>
          </div>

          {/* 원본 파일 */}
          <div>
            <Label>원본 영상 파일</Label>
            <OriginalFileInput onBusy={setBusy} />
            <p className="mt-1 text-xs text-gray-500">구매자가 내려받을 파일입니다. 올리지 않으면 구매자는 YouTube 영상 주소를 엽니다.</p>
          </div>

          {/* 카테고리 */}
          <div>
            <Label htmlFor="category" required>카테고리</Label>
            <Select id="category" name="category" required>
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
              placeholder="#바이럴 #댄스 #챌린지 (공백 또는 쉼표로 구분)"
            />
            <p className="mt-1 text-xs text-gray-500"># 없이 입력해도 자동으로 추가됩니다.</p>
          </div>

          {/* 가격 */}
          <div>
            <Label htmlFor="price" required>판매 가격</Label>
            <Select id="price" name="price" required>
              <option value="">가격을 선택하세요</option>
              {PRICE_OPTIONS.filter((o) => o.value !== "custom").map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </Select>
            <p className="mt-1 text-xs text-gray-500">최소 1,000원 ~ 최대 500,000원</p>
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

          <fieldset disabled={busy}><SubmitButton size="lg" className="w-full">등록 신청하기</SubmitButton></fieldset>
        </form>
      </div>
    </div>
  );
}
