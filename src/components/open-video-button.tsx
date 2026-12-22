import { Download, ExternalLink } from "lucide-react";

/** 구매한 원본 파일을 내려받거나, 파일이 없으면 원본 영상을 새 창에서 연다. 원본이 없는 샘플 데이터는 버튼 대신 안내를 보여 준다. */
export function OpenVideoButton({ id, available, file = false, className = "px-4 py-2 text-xs" }: { id: string; available: boolean; file?: boolean; className?: string }) {
  if (!available) return <span className="shrink-0 rounded-xl bg-gray-100 px-3 py-2 text-xs text-gray-600">샘플 영상</span>;
  return (
    <a href={`/api/purchases/${id}/open`} target="_blank" rel="noreferrer"
      className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-accent-600 font-bold text-white transition hover:bg-accent-700 ${className}`}>
      {file ? <><Download size={14} />원본 파일 받기</> : <><ExternalLink size={14} />원본 영상 열기</>}
    </a>
  );
}
