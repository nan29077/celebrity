"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createLiveBroadcastAction } from "@/lib/actions/live-actions";

function CopyButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    const full = `${window.location.origin}${url}`;
    navigator.clipboard.writeText(full);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      type="button"
      onClick={handleCopy}
      className="flex items-center gap-2 rounded-xl border border-accent-400 bg-accent-400/10 px-4 py-2.5 text-sm font-semibold text-accent-400 hover:bg-accent-400/20 transition"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
      </svg>
      {copied ? "복사됨!" : "링크 복사"}
    </button>
  );
}

function KakaoShareButton({ url, title }: { url: string; title: string }) {
  const fullUrl = `${window.location.origin}${url}`;
  const shareUrl = `https://sharer.kakao.com/talk/friends/picker/link?app_key=DEMO&link_ver=4.0&template_object=%7B%22object_type%22%3A%22text%22%2C%22text%22%3A%22${encodeURIComponent(title)}%22%2C%22link%22%3A%7B%22web_url%22%3A%22${encodeURIComponent(fullUrl)}%22%7D%7D`;
  return (
    <a
      href={shareUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition hover:opacity-80"
      style={{ background: "#FEE500", color: "#191919" }}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 3C6.477 3 2 6.477 2 10.667c0 2.711 1.68 5.09 4.2 6.472l-1.062 4.002c-.094.355.38.629.666.393L10.87 18.9c.371.05.75.077 1.13.077 5.523 0 10-3.477 10-7.41C22 6.477 17.523 3 12 3z" />
      </svg>
      카카오톡 공유
    </a>
  );
}

export default function NewLiveBroadcastPage() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ id: string; broadcast_url: string; title: string } | null>(null);
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [products, setProducts] = useState<Array<{ id: string; name: string; price: number; main_image_url: string }>>([]);
  const [productsLoaded, setProductsLoaded] = useState(false);

  // 상품 목록 로드
  const loadProducts = async () => {
    if (productsLoaded) return;
    try {
      const res = await fetch("/api/products-list");
      if (res.ok) {
        const data = await res.json();
        setProducts(data);
      }
    } catch {
      // 오류 무시
    }
    setProductsLoaded(true);
  };

  const toggleProduct = (id: string) => {
    setSelectedProducts((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const form = e.currentTarget;
    const formData = new FormData(form);
    selectedProducts.forEach((id) => formData.append("product_ids", id));

    startTransition(async () => {
      const res = await createLiveBroadcastAction(formData);
      if (res.error) {
        setError(res.error);
      } else if (res.success && res.id && res.broadcast_url) {
        const title = formData.get("title") as string;
        setResult({ id: res.id, broadcast_url: res.broadcast_url, title });
      }
    });
  };

  if (result) {
    return (
      <div className="mx-auto max-w-lg space-y-6 pt-8">
        <div className="rounded-2xl border border-accent-400/30 bg-gray-900 p-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-accent-400/10">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-accent-400">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
              <polyline points="22 4 12 14.01 9 11.01"/>
            </svg>
          </div>
          <h2 className="text-xl font-bold text-white mb-1">방송이 생성되었습니다!</h2>
          <p className="text-sm text-gray-400 mb-6">{result.title}</p>

          <div className="mb-6 rounded-xl bg-gray-800 px-4 py-3 text-left">
            <p className="text-xs text-gray-500 mb-1">방송 링크</p>
            <p className="text-sm font-mono text-accent-400 break-all">
              {typeof window !== "undefined" ? `${window.location.origin}${result.broadcast_url}` : result.broadcast_url}
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <CopyButton url={result.broadcast_url} />
            <KakaoShareButton url={result.broadcast_url} title={result.title} />
            <Link
              href={result.broadcast_url}
              target="_blank"
              className="flex items-center justify-center gap-2 rounded-xl border border-gray-700 bg-gray-800 px-4 py-2.5 text-sm font-medium text-gray-300 hover:bg-gray-700 transition"
            >
              방송 페이지 미리보기
            </Link>
            <button
              type="button"
              onClick={() => router.push("/creator/live-commerce")}
              className="rounded-xl bg-accent-400 px-4 py-2.5 text-sm font-semibold text-black hover:bg-accent-500 transition"
            >
              내 방송 목록으로
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/creator/live-commerce"
          className="rounded-lg p-2 text-gray-400 hover:bg-gray-800 hover:text-white transition"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
        </Link>
        <div>
          <h1 className="text-xl font-bold text-white">새 라이브 방송 만들기</h1>
          <p className="text-sm text-gray-400">YouTube 라이브와 상품을 연결해 방송을 시작하세요</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* 방송 기본 정보 */}
        <div className="rounded-2xl border border-gray-800 bg-gray-900 p-6 space-y-4">
          <h2 className="text-sm font-bold text-accent-400 uppercase tracking-widest">방송 정보</h2>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">방송 제목 *</label>
            <input
              name="title"
              required
              placeholder="오늘의 라이브 방송 제목을 입력하세요"
              className="w-full rounded-xl border border-gray-700 bg-gray-800 px-4 py-2.5 text-sm text-white placeholder:text-gray-600 focus:border-accent-400 focus:outline-none focus:ring-2 focus:ring-accent-400/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">방송 설명</label>
            <textarea
              name="description"
              rows={3}
              placeholder="방송 내용을 간략히 설명해주세요"
              className="w-full rounded-xl border border-gray-700 bg-gray-800 px-4 py-2.5 text-sm text-white placeholder:text-gray-600 focus:border-accent-400 focus:outline-none focus:ring-2 focus:ring-accent-400/20 resize-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">YouTube 라이브 URL *</label>
            <input
              name="youtube_url"
              required
              type="url"
              placeholder="https://www.youtube.com/live/..."
              className="w-full rounded-xl border border-gray-700 bg-gray-800 px-4 py-2.5 text-sm text-white placeholder:text-gray-600 focus:border-accent-400 focus:outline-none focus:ring-2 focus:ring-accent-400/20"
            />
            <p className="mt-1.5 text-xs text-gray-600">YouTube 라이브 스트리밍 URL 또는 watch?v= URL</p>
          </div>
        </div>

        {/* 상품 선택 */}
        <div className="rounded-2xl border border-gray-800 bg-gray-900 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-accent-400 uppercase tracking-widest">상품 선택</h2>
            <button
              type="button"
              onClick={loadProducts}
              className="text-xs text-gray-400 hover:text-accent-400 transition"
            >
              {productsLoaded ? "새로고침" : "상품 목록 불러오기"}
            </button>
          </div>

          {!productsLoaded ? (
            <button
              type="button"
              onClick={loadProducts}
              className="w-full rounded-xl border border-dashed border-gray-700 py-8 text-sm text-gray-500 hover:border-accent-400/50 hover:text-accent-400 transition"
            >
              클릭하여 상품 목록 불러오기
            </button>
          ) : products.length === 0 ? (
            <p className="text-center py-6 text-sm text-gray-500">등록된 상품이 없습니다.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {products.map((p) => {
                const selected = selectedProducts.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggleProduct(p.id)}
                    className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                      selected
                        ? "border-accent-400/50 bg-accent-400/10"
                        : "border-gray-700 bg-gray-800 hover:border-gray-600"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.main_image_url} alt={p.name} className="h-10 w-10 rounded-lg object-cover flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-white truncate">{p.name}</p>
                      <p className="text-xs text-accent-400">{p.price.toLocaleString("ko-KR")}원</p>
                    </div>
                    <div className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${
                      selected ? "border-accent-400 bg-accent-400" : "border-gray-600"
                    }`}>
                      {selected && (
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="black" strokeWidth="3">
                          <polyline points="20 6 9 17 4 12"/>
                        </svg>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {selectedProducts.length > 0 && (
            <p className="text-xs text-accent-400">{selectedProducts.length}개 상품 선택됨</p>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <div className="flex gap-3">
          <Link
            href="/creator/live-commerce"
            className="flex-1 rounded-xl border border-gray-700 bg-gray-800 px-4 py-3 text-center text-sm font-medium text-gray-300 hover:bg-gray-700 transition"
          >
            취소
          </Link>
          <button
            type="submit"
            disabled={isPending}
            className="flex-1 rounded-xl bg-accent-400 px-4 py-3 text-sm font-bold text-black hover:bg-accent-500 transition disabled:opacity-50"
          >
            {isPending ? "생성 중..." : "방송 생성"}
          </button>
        </div>
      </form>
    </div>
  );
}
