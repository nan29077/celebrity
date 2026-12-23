"use client";

import { useActionState } from "react";
import { Card, Field, Input } from "@/components/ui";
import { SubmitButton, FormMessage, initialActionState, keepInput } from "@/components/form";
import { saveAiStorySettingsAction } from "@/lib/actions/commerce-actions";
import type { AiStorySettings } from "@/lib/schema";

export function AiStorySettingsForm({ settings, saved }: {
  settings: Omit<AiStorySettings, "api_key" | "webhook_secret">;
  /** 키 값 대신 저장 여부만 받는다. */
  saved: { api_key: boolean; webhook_secret: boolean };
}) {
  const [state, action] = useActionState(saveAiStorySettingsAction, initialActionState);
  return (
    <form action={action} ref={keepInput} className="space-y-6">
      <Card>
        <h2 className="mb-1 text-base font-bold">AI스토리 연동 설정</h2>
        <p className="mb-4 text-sm text-gray-500">
          AI스토리 앱이 보내는 동화 제작 의뢰를 받기 위한 설정입니다. 사용과 자동 수신을 켜고 Webhook 시크릿을 저장하면 의뢰를 받기 시작합니다.
        </p>
        <label className="mb-4 flex items-center gap-2 text-sm font-semibold text-gray-800">
          <input type="checkbox" name="enabled" defaultChecked={settings.enabled} className="h-5 w-5 shrink-0 rounded border-gray-300" />
          AI스토리 연동 사용
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="API Base URL" className="sm:col-span-2" hint="AI스토리에서 API 규격을 받은 뒤 쓰는 값입니다. 의뢰를 받는 데는 필요하지 않습니다.">
            <Input name="api_base" inputMode="url" defaultValue={settings.api_base} placeholder="https://api.ai-story.example.com" />
          </Field>
          <Field label="API Key">
            <Input name="api_key" type="password" autoComplete="new-password" placeholder={saved.api_key ? "저장됨 (바꿀 때만 입력)" : "AI스토리 API Key"} />
          </Field>
          <Field label="Webhook 시크릿" hint="동화 의뢰 수신 서명 검증용">
            <Input name="webhook_secret" type="password" autoComplete="new-password" placeholder={saved.webhook_secret ? "저장됨 (바꿀 때만 입력)" : "Webhook Secret"} />
          </Field>
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" name="auto_import" defaultChecked={settings.auto_import} className="h-5 w-5 shrink-0 rounded border-gray-300" />
          동화 제작 의뢰 자동 수신 (검수 대기 캠페인으로 등록)
        </label>
      </Card>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SubmitButton className="shrink-0" size="lg">설정 저장</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
