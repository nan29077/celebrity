"use client";

import { useActionState } from "react";
import { Card, Field, Input, Select } from "@/components/ui";
import { SubmitButton, FormMessage, initialActionState, keepInput } from "@/components/form";
import { saveCafe24SettingsAction } from "@/lib/actions/commerce-actions";
import type { Cafe24Settings } from "@/lib/schema";

export function Cafe24SettingsForm({
  settings,
  saved,
  defaultCommission,
}: {
  settings: Omit<Cafe24Settings, "client_secret" | "access_token" | "refresh_token">;
  /** 키 값 대신 저장 여부만 받는다. */
  saved: { client_secret: boolean; access_token: boolean; refresh_token: boolean };
  defaultCommission: number;
}) {
  const [state, action] = useActionState(saveCafe24SettingsAction, initialActionState);

  return (
    <form action={action} ref={keepInput} className="space-y-6">
      <Card>
        <h2 className="mb-1 text-base font-bold">카페24 Open API 연동</h2>
        <p className="mb-4 text-sm text-gray-500">
          아래 값을 입력하고 &quot;실제 연동 사용&quot;을 켜면 상품 등록 시 카페24에 자동 등록됩니다.
          입력 전에는 미리보기(mock) 모드로 동작합니다.
        </p>
        <label className="mb-4 flex items-center gap-2 text-sm font-semibold text-gray-800">
          <input
            type="checkbox" name="enabled" defaultChecked={settings.enabled}
            className="h-5 w-5 shrink-0 rounded border-gray-300"
          />
          실제 연동 사용 (체크 해제 시 미리보기 모드)
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="몰 아이디 (mall_id)" hint="예: myshop → myshop.cafe24.com">
            <Input name="mall_id" defaultValue={settings.mall_id} placeholder="myshop" />
          </Field>
          <Field label="API 버전">
            <Input name="api_version" defaultValue={settings.api_version || "2024-06-01"} />
          </Field>
          <Field label="Client ID">
            <Input name="client_id" defaultValue={settings.client_id} placeholder="앱 Client ID" />
          </Field>
          <Field label="Client Secret">
            <Input name="client_secret" type="password" autoComplete="new-password" placeholder={saved.client_secret ? "저장됨 (바꿀 때만 입력)" : "앱 Client Secret"} />
          </Field>
          <Field label="Access Token">
            <Input name="access_token" type="password" autoComplete="new-password" placeholder={saved.access_token ? "저장됨 (바꿀 때만 입력)" : "OAuth Access Token"} />
          </Field>
          <Field label="Refresh Token">
            <Input name="refresh_token" type="password" autoComplete="new-password" placeholder={saved.refresh_token ? "저장됨 (바꿀 때만 입력)" : "OAuth Refresh Token"} />
          </Field>
          <Field label="쇼핑몰 번호 (shop_no)">
            <Input type="number" inputMode="numeric" name="shop_no" min={1} defaultValue={settings.shop_no || 1} />
          </Field>
        </div>
      </Card>

      <Card>
        <h2 className="mb-1 text-base font-bold">쇼츠 커머스 기본값</h2>
        <Field label="기본 판매 수수료율" hint="상품 등록 시 기본값으로 적용되는 크리에이터 수수료율(%)">
          <Input type="number" inputMode="numeric" name="default_commission_rate" min={0} max={90} defaultValue={defaultCommission} />
        </Field>
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SubmitButton className="shrink-0" size="lg">설정 저장</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
