"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { updateLiveBroadcastInfoAction } from "@/lib/actions/live-actions";

interface Props {
  broadcastId: string;
  initialTitle: string;
  initialDescription: string;
  initialYoutubeUrl: string;
}

export default function EditBroadcastForm({
  broadcastId,
  initialTitle,
  initialDescription,
  initialYoutubeUrl,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [youtubeUrl, setYoutubeUrl] = useState(initialYoutubeUrl);
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) { setError("방송 제목을 입력하세요."); return; }
    if (!youtubeUrl.trim()) { setError("YouTube URL을 입력하세요."); return; }
    setError("");
    startTransition(async () => {
      const result = await updateLiveBroadcastInfoAction(broadcastId, {
        title: title.trim(),
        description: description.trim(),
        youtube_url: youtubeUrl.trim(),
      });
      if (result.error) { setError(result.error); return; }
      router.push("/creator/live-commerce");
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label className="block text-sm font-semibold text-gray-500 mb-1.5">방송 제목 *</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="ex) 여름 신상품 라이브 쇼핑"
          className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-900 placeholder:text-gray-600 focus:border-accent-400 focus:outline-none"
          required
        />
      </div>

      <div>
        <label className="block text-sm font-semibold text-gray-500 mb-1.5">방송 설명</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          placeholder="방송에 대한 간단한 설명"
          className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-900 placeholder:text-gray-600 focus:border-accent-400 focus:outline-none resize-none"
        />
      </div>

      <div>
        <label className="block text-sm font-semibold text-gray-500 mb-1.5">YouTube 라이브 URL *</label>
        <input
          type="url"
          value={youtubeUrl}
          onChange={(e) => setYoutubeUrl(e.target.value)}
          placeholder="https://www.youtube.com/watch?v=..."
          className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-900 placeholder:text-gray-600 focus:border-accent-400 focus:outline-none"
          required
        />
        <p className="mt-1.5 text-xs text-gray-500">
          YouTube 라이브 URL, youtu.be 단축 URL 모두 지원합니다.
        </p>
      </div>

      {error && (
        <p className="rounded-xl bg-red-50 border border-red-500/30 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      <div className="flex gap-3 pt-2">
        <Link
          href="/creator/live-commerce"
          className="flex-1 rounded-xl border border-gray-200 py-3 text-center text-sm font-semibold text-gray-500 hover:bg-gray-50 transition"
        >
          취소
        </Link>
        <button
          type="submit"
          disabled={isPending}
          className="flex-1 rounded-xl bg-accent-600 py-3 text-sm font-bold text-white hover:bg-accent-700 transition disabled:opacity-60"
        >
          {isPending ? "저장 중..." : "저장하기"}
        </button>
      </div>
    </form>
  );
}
