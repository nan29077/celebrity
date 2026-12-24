"use client";

import { useState, useRef } from "react";
import { IconUpload, IconX, IconFile, IconFilm } from "@/components/icons";

interface FileUploadProps {
  name: string;
  accept?: string;
  label?: string;
  hint?: string;
  className?: string;
}

/**
 * 파일을 Base64로 인코딩하여 hidden input에 저장하는 파일 업로드 컴포넌트.
 * 3개의 hidden input: name (Base64 데이터), name_file_name (파일명), name_file_type (MIME)
 */
export function FileUpload({
  name,
  accept = "image/*,video/*",
  label = "파일 첨부",
  hint = "이미지 또는 동영상 파일을 업로드하세요.",
  className,
}: FileUploadProps) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileType, setFileType] = useState<string | null>(null);
  const [fileData, setFileData] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // 한 번에 보낼 수 있는 폼은 10MB다. 파일은 보낼 때 약 1.4배로 커진다.
    if (file.size > 6 * 1024 * 1024) {
      e.target.value = "";
      setError("파일은 6MB까지 첨부할 수 있습니다. 더 큰 영상은 참고 링크에 주소를 넣어 주세요.");
      return;
    }
    setError(null);
    setLoading(true);
    setFileName(file.name);
    setFileType(file.type);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result;
      if (typeof result === "string") {
        setFileData(result);
      }
      setLoading(false);
    };
    reader.onerror = () => setLoading(false);
    reader.readAsDataURL(file);
  };

  const handleClear = () => {
    setFileName(null);
    setFileType(null);
    setFileData(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const isVideo = fileType?.startsWith("video/") ?? false;

  return (
    <div className={className}>
      {/* Hidden inputs for form submission */}
      <input type="hidden" name={`${name}_file_data`} value={fileData ?? ""} />
      <input type="hidden" name={`${name}_file_name`} value={fileName ?? ""} />
      <input type="hidden" name={`${name}_file_type`} value={fileType ?? ""} />

      {fileName ? (
        <div className="flex items-center gap-2 rounded-xl border border-gray-300 bg-gray-50 px-3 py-2">
          {isVideo ? (
            <IconFilm size={16} className="shrink-0 text-accent-600" />
          ) : (
            <IconFile size={16} className="shrink-0 text-accent-600" />
          )}
          <span className="flex-1 truncate text-sm text-gray-700">{fileName}</span>
          {loading && <span className="text-xs text-gray-500">처리 중...</span>}
          {!loading && (
            <button
              type="button"
              onClick={handleClear}
              className="text-gray-500 hover:text-red-500"
              aria-label="파일 제거"
            >
              <IconX size={14} />
            </button>
          )}
        </div>
      ) : (
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 px-4 py-6 text-center hover:border-accent-600 hover:bg-purple-50/30 transition-colors">
          <IconUpload size={24} className="mb-2 text-gray-500" />
          <span className="text-sm font-medium text-gray-600">{label}</span>
          <span className="mt-1 text-xs text-gray-500">{hint}</span>
          <input
            ref={inputRef}
            type="file"
            accept={accept}
            onChange={handleChange}
            className="hidden"
          />
        </label>
      )}
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-600">{error}</p>}
    </div>
  );
}
