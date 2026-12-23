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
  hasRecording: boolean;
}

export default function EditBroadcastForm({
  broadcastId,
  initialTitle,
  initialDescription,
  initialYoutubeUrl,
  hasRecording,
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
    if (!hasRecording && !youtubeUrl.trim()) { setError("YouTube URL을 입력하세요."); return; }
    setError("");
    startTransition(async () => {
      const result = await updateLiveBroadcastInfoAction(broadcastId, {
        title: title.trim(),
        description: description.trim(),
        youtube_url: youtubeUrl.trim() || undefined,
      });
      if (result.error) { setError(result.error); return; }
      router.push("/creator/live-commerce");
    });
  };

  return (
    <form onSubmit={handleSubmit} className="ws-card space-y-5 border border-gray-200 bg-white p-6">
      <div>
        <label htmlFor="live-title" className="block text-sm font-semibold text-gray-700 mb-1.5">방송 제목 *</label>
        <input id="live-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="ex) 여름 신상품 라이브 쇼핑"
          className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-900 placeholder:text-gray-600 focus:border-accent-400 focus:outline-none"
          required
        />
      </div>

      <div>
        <label htmlFor="live-description" className="block text-sm font-semibold text-gray-700 mb-1.5">방송 설명</label>
        <textarea id="live-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          placeholder="방송에 대한 간단한 설명"
          className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-900 placeholder:text-gray-600 focus:border-accent-400 focus:outline-none resize-none"
        />
      </div>

      <div>
        <label htmlFor="live-url" className="block text-sm font-semibold text-gray-700 mb-1.5">YouTube 라이브 URL{!hasRecording && " *"}</label>
        <input
          id="live-url"
          type="url"
          value={youtubeUrl}
          onChange={(e) => setYoutubeUrl(e.target.value)}
          placeholder="https://www.youtube.com/watch?v=..."
          className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-900 placeholder:text-gray-600 focus:border-accent-400 focus:outline-none"
          required={!hasRecording}
        />
        <p className="mt-1.5 text-xs text-gray-500">
          {hasRecording
            ? "비워 두면 녹화 영상을 유지합니다. YouTube 주소를 저장하면 이 방송의 녹화 영상과 썸네일이 YouTube 영상으로 교체됩니다."
            : "YouTube 라이브 URL, youtu.be 단축 URL 모두 지원합니다."}
        </p>
      </div>

      {error && (
        <p className="rounded-xl bg-red-50 border border-red-500/30 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      <div className="flex gap-3 pt-2">
        <Link
          href="/creator/live-commerce"
          className="flex-1 rounded-full border border-gray-200 py-3 text-center text-sm font-semibold text-gray-500 hover:bg-gray-50 transition"
        >
          취소
        </Link>
        <button
          type="submit"
          disabled={isPending}
          className="brand-primary min-h-11 flex-1 py-3 text-sm disabled:opacity-60"
        >
          {isPending ? "저장 중..." : "저장하기"}
        </button>
      </div>
    </form>
  );
}
