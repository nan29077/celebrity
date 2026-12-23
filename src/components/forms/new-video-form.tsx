"use client";

import { useState } from "react";
import { useActionState } from "react";
import { createVideoAction } from "@/lib/actions/video-actions";
import { Card, Field, Input, Textarea, Select } from "@/components/ui";
import { SubmitButton, FormMessage, FieldError, initialActionState, keepInput } from "@/components/form";
import { OriginalFileInput } from "@/components/shorts-market/file-input";
import { PLATFORM_LABELS, type Platform, type Video } from "@/lib/schema";
import { isUploadPath } from "@/lib/uploads";

interface Cat {
  id: string;
  name: string;
  platform: Platform;
}

/** 독점 영상 등록과 수정에 함께 쓴다. */
export function NewVideoForm({ categories, video, reviewed = false }: { categories: Cat[]; video?: Video; reviewed?: boolean }) {
  const [state, formAction] = useActionState(createVideoAction, initialActionState);
  const [busy, setBusy] = useState(false);
  const [platform, setPlatform] = useState<Platform>(video?.platform ?? "youtube");
  const platforms: Platform[] = ["youtube", "instagram", "tiktok"];
  const cats = categories.filter((c) => c.platform === platform);

  return (
    <Card>
      <form action={formAction} ref={keepInput} className="space-y-4">
        {video && <input type="hidden" name="edit_id" value={video.id} />}
        {reviewed && <p className="rounded-xl bg-yellow-50 px-4 py-3 text-sm text-yellow-800">저장하면 다시 심사를 받으며, 승인될 때까지 마켓에서 보이지 않습니다.</p>}
        <Field label="제목" required>
          <Input name="title" defaultValue={video?.title} required />
          <FieldError state={state} name="title" />
        </Field>
        <Field label="설명">
          <Textarea name="description" defaultValue={video?.description} placeholder="영상 소개, 사용처 등" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="플랫폼" required>
            <Select name="platform" value={platform} onChange={(e) => setPlatform(e.target.value as Platform)}>
              {platforms.map((p) => (
                <option key={p} value={p}>{PLATFORM_LABELS[p]}</option>
              ))}
            </Select>
          </Field>
          <Field label="카테고리">
            <Select name="category_id" defaultValue={video?.category_id ?? ""}>
              <option value="">선택 안함</option>
              {cats.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="영상 길이(초)" required>
            <Input type="number" name="duration_seconds" defaultValue={video?.duration_seconds} min={1} required />
            <FieldError state={state} name="duration_seconds" />
          </Field>
          <Field label="판매 가격(원)" required>
            <Input type="number" name="price" defaultValue={video?.price} min={1000} step={100} required />
            <FieldError state={state} name="price" />
          </Field>
        </div>
        <Field label="태그" hint="쉼표로 구분 (예: 유머, 강아지)">
          <Input name="tags" defaultValue={video?.tags.join(", ")} />
        </Field>
        <Field label="원본 영상 파일" hint={video && isUploadPath(video.original_video_url) ? "올려 둔 파일이 있습니다. 바꿀 때만 새로 고르세요." : "구매한 한 사람만 내려받을 수 있습니다. 용량이 크면 아래에 공유 주소를 입력하세요."}>
          <OriginalFileInput onBusy={setBusy} />
        </Field>
        <Field label="원본 영상 주소" hint="파일을 올리지 않을 때만 입력하세요. 구매한 사람에게만 공개됩니다.">
          <Input name="original_video_url" defaultValue={video && !isUploadPath(video.original_video_url) ? video.original_video_url : ""} type="url" placeholder="https://drive.google.com/..." />
          <FieldError state={state} name="original_video_url" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="미리보기 영상 주소" hint="YouTube 주소나 mp4 주소. 누구나 볼 수 있습니다.">
            <Input name="preview_video_url" defaultValue={video?.preview_video_url ?? ""} placeholder="https://.../preview.mp4" />
            <FieldError state={state} name="preview_video_url" />
          </Field>
          <Field label="썸네일 이미지 주소">
            <Input name="thumbnail_url" defaultValue={video?.thumbnail_url ?? ""} placeholder="https://.../thumb.jpg" />
            <FieldError state={state} name="thumbnail_url" />
          </Field>
        </div>
        <label className="flex items-start gap-2 text-sm text-gray-700">
          <input type="checkbox" name="copyright_confirmed" defaultChecked={video?.copyright_confirmed} className="mt-0.5" />
          <span>본 영상의 저작권을 보유하고 있으며 판매 권한이 있음을 확인합니다. (필수)</span>
        </label>
        <FieldError state={state} name="copyright_confirmed" />
        <FormMessage state={state} />
        <fieldset disabled={busy}><SubmitButton>{video ? "저장하기" : "등록하기"}</SubmitButton></fieldset>
      </form>
    </Card>
  );
}
