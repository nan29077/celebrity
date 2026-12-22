"use client";

// 썸네일이 없거나 로드 실패 시 사용할 fallback 이미지 (세로형 9:16 비율)
const FALLBACK_PORTRAIT = "/building/spring/commerce.webp";
// 가로형 16:9 fallback
const FALLBACK_LANDSCAPE = "/building/spring/studio.webp";

interface ThumbImageProps {
  src: string;
  alt: string;
  className?: string;
  portrait?: boolean; // true면 9:16 fallback, false면 16:9 fallback
}

export function ThumbImage({ src, alt, className, portrait = false }: ThumbImageProps) {
  const fallback = portrait ? FALLBACK_PORTRAIT : FALLBACK_LANDSCAPE;

  function handleError(e: React.SyntheticEvent<HTMLImageElement>) {
    const img = e.currentTarget;
    if (img.getAttribute("src") !== fallback) {
      img.onerror = null;
      img.src = fallback;
    }
  }

  return (
    <img
      src={src && src.trim() !== "" ? src : fallback}
      alt={alt}
      className={className}
      referrerPolicy="no-referrer"
      onError={handleError}
    />
  );
}
