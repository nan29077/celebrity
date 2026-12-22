"use client";

import { useState } from "react";
import { useBuilding } from "@/components/layout/building-theme";

interface ThumbImageProps {
  src: string;
  alt: string;
  className?: string;
  portrait?: boolean;
}

export function ThumbImage({ src, alt, className, portrait = false }: ThumbImageProps) {
  const theme = useBuilding();
  const fallback = `/building/${theme.id}/${portrait ? "commerce" : "studio"}.webp`;
  const [failed, setFailed] = useState<string>();
  const useFallback = !src?.trim() || failed === src;
  return (
    <img
      src={useFallback ? fallback : src}
      alt={alt}
      className={className}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(src)}
      ref={img => { if (!useFallback && img?.complete && !img.naturalWidth) setFailed(src); }}
    />
  );
}
