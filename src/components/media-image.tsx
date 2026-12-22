"use client";

import { useState, type ImgHTMLAttributes } from "react";
import { ImageOff, Package } from "lucide-react";
import { cn } from "@/lib/cn";

export function MediaImage({ src, alt, className, product, ...props }: Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src?: string | null;
  product?: boolean;
}) {
  const [failed, setFailed] = useState<string>();
  if (!src || failed === src) {
    const Icon = product ? Package : ImageOff;
    return (
      <span className={cn(className, "inline-flex items-center justify-center bg-gray-100 text-gray-500")}
        role="img" aria-label={alt ? alt + " 이미지 없음" : "이미지 없음"}>
        <Icon size={21} strokeWidth={1.5} />
      </span>
    );
  }
  return (
    <img {...props} src={src} className={className} alt={alt ?? ""}
      onError={() => setFailed(src)}
      ref={img => { if (img?.complete && !img.naturalWidth) setFailed(src); }} />
  );
}
