"use client";

export function DownloadButton() {
  return (
    <button
      type="button"
      onClick={() => alert("다운로드 기능은 준비 중입니다.")}
      className="shrink-0 flex items-center gap-1.5 rounded-xl bg-accent-400 px-4 py-2 text-xs font-bold text-black hover:bg-accent-500 transition"
    >
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
        <polyline points="7 10 12 15 17 10" />
        <line x1="12" y1="15" x2="12" y2="3" />
      </svg>
      다운로드
    </button>
  );
}
