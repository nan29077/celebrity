export const VIDEO_TYPES: Record<string, string> = {
  mp4: "video/mp4",
  m4v: "video/x-m4v",
  mov: "video/quicktime",
  webm: "video/webm",
  avi: "video/x-msvideo",
  mkv: "video/x-matroska",
};
/** 맞춤 의뢰에 붙이는 참고 파일 */
export const ATTACHMENT_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  pdf: "application/pdf",
  mp4: "video/mp4",
};
export const FILE_TYPES = { ...ATTACHMENT_TYPES, ...VIDEO_TYPES };
export const MAX_ATTACHMENT_MB = 20;
export const MAX_ATTACHMENTS = 3;
export const MAX_UPLOAD_MB = 100;
export const UPLOAD_PATH = /^\/uploads\/[\w-]+\.[a-z0-9]+$/;

/** 저장된 업로드 파일 주소인지. 영상 확장자만 허용한다. */
export function isUploadPath(value: unknown): value is string {
  return typeof value === "string" && UPLOAD_PATH.test(value) && Object.hasOwn(VIDEO_TYPES, value.split(".").pop()!);
}

/** 문제가 없으면 null */
export function uploadError(file: { name: string; size: number }): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!Object.hasOwn(VIDEO_TYPES, ext)) return `영상 파일(${Object.keys(VIDEO_TYPES).join(", ")})만 올릴 수 있습니다.`;
  if (!file.size) return "빈 파일은 올릴 수 없습니다.";
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return `${MAX_UPLOAD_MB}MB 이하 파일만 올릴 수 있습니다. 더 큰 영상은 링크로 제출해 주세요.`;
  return null;
}

export function isAttachmentPath(value: unknown): value is string {
  return typeof value === "string" && UPLOAD_PATH.test(value) && Object.hasOwn(ATTACHMENT_TYPES, value.split(".").pop()!);
}

export function attachmentError(file: { name: string; size: number }): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!Object.hasOwn(ATTACHMENT_TYPES, ext)) return `${Object.keys(ATTACHMENT_TYPES).join(", ")} 파일만 첨부할 수 있습니다.`;
  if (!file.size) return "빈 파일은 올릴 수 없습니다.";
  if (file.size > MAX_ATTACHMENT_MB * 1024 * 1024) return `${MAX_ATTACHMENT_MB}MB 이하 파일만 첨부할 수 있습니다.`;
  return null;
}
