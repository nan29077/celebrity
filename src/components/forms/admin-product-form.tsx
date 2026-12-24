"use client";

import { useActionState } from "react";
import { Card, Field, Input, Select, Textarea } from "@/components/ui";
import { SubmitButton, FormMessage, FieldError, initialActionState, keepInput } from "@/components/form";
import { createProductAction, updateProductAction } from "@/lib/actions/commerce-actions";
import { FREE_SHIPPING_FROM, type CategoryNode } from "@/lib/commerce";
import type { Product } from "@/lib/schema";

export function AdminProductForm({
  product,
  categoryTree,
  defaultCommission,
  cafe24Configured,
}: {
  /** 있으면 이 상품을 수정한다. */
  product?: Product;
  categoryTree: CategoryNode[];
  defaultCommission: number;
  cafe24Configured: boolean;
}) {
  const [state, action] = useActionState(product ? updateProductAction : createProductAction, initialActionState);

  return (
    <form action={action} ref={keepInput} className="space-y-6">
      {product && (
        <>
          <input type="hidden" name="product_id" value={product.id} />
          <input type="hidden" name="stock_before" value={product.stock} />
        </>
      )}
      {/* 기본 정보 */}
      <Card>
        <h2 className="mb-4 text-base font-bold">기본 정보</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="상품명" required className="sm:col-span-2">
            <Input name="name" defaultValue={product?.name} placeholder="예: 데일리 수분 세럼 50ml" required />
            <FieldError state={state} name="name" />
          </Field>
          <Field label="상품코드" hint={product ? "비우면 지금 코드를 유지합니다" : "비우면 자동 생성됩니다 (카페24 custom_product_code)"}>
            <Input name="product_code" defaultValue={product?.product_code} placeholder="예: CBT-BTY-0001" />
          </Field>
          <Field label="카테고리">
            <Select name="category_id" defaultValue={product?.category_id ?? ""}>
              <option value="">선택 안 함</option>
              {categoryTree.map((major) => (
                <optgroup key={major.id} label={major.name}>
                  <option value={major.id}>{major.name} (대분류)</option>
                  {major.children.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {major.name} &gt; {sub.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </Field>
          <Field label="브랜드">
            <Input name="brand" defaultValue={product?.brand ?? ""} placeholder="예: 글로우랩" />
          </Field>
          <Field label="제조사">
            <Input name="manufacturer" defaultValue={product?.manufacturer ?? ""} placeholder="예: 글로우랩" />
          </Field>
          <Field label="원산지">
            <Input name="origin" defaultValue={product?.origin ?? ""} placeholder="예: 대한민국" />
          </Field>
          <Field label="모델명">
            <Input name="model_name" defaultValue={product?.model_name ?? ""} placeholder="예: GL-SR-50" />
          </Field>
        </div>
      </Card>

      {/* 판매 정보 */}
      <Card>
        <h2 className="mb-4 text-base font-bold">판매 정보</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="소비자가(정가)" hint="원">
            <Input type="number" inputMode="numeric" name="retail_price" min={0} defaultValue={product?.retail_price ?? 0} />
          </Field>
          <Field label="판매가" required hint="원">
            <Input type="number" inputMode="numeric" name="price" min={1} defaultValue={product?.price} required />
            <FieldError state={state} name="price" />
          </Field>
          <Field label="공급가" hint="원">
            <Input type="number" inputMode="numeric" name="supply_price" min={0} defaultValue={product?.supply_price ?? 0} />
          </Field>
          <Field label="재고 수량">
            <Input type="number" inputMode="numeric" name="stock" min={0} defaultValue={product?.stock ?? 0} />
          </Field>
          <Field label="크리에이터 판매 수수료율" hint="쇼츠 판매 시 크리에이터 적립 %">
            <Input type="number" inputMode="numeric" name="commission_rate" min={0} max={90} defaultValue={product?.commission_rate ?? defaultCommission} />
          </Field>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="옵션명" hint="예: 색상 / 사이즈 (선택)">
            <Input name="option_name" defaultValue={product?.options[0]?.name} placeholder="예: 색상" />
          </Field>
          <Field label="옵션값" hint="쉼표로 구분 — 예: 블랙,화이트,핑크">
            <Input name="option_values" defaultValue={product?.options[0]?.values.join(",")} placeholder="블랙,화이트,핑크" />
          </Field>
        </div>
      </Card>

      {/* 상세 설명 & 이미지 */}
      <Card>
        <h2 className="mb-4 text-base font-bold">상세 설명 &amp; 이미지</h2>
        <div className="space-y-4">
          <Field label="상품 요약설명">
            <Input name="summary" defaultValue={product?.summary} placeholder="한 줄 요약 (목록/추천에 노출)" />
          </Field>
          <Field label="상세 설명">
            <Textarea name="description" defaultValue={product?.description} rows={6} placeholder="상품 상세 설명 (HTML/텍스트)" />
          </Field>
          <Field label="대표 이미지 URL">
            <Input name="main_image_url" defaultValue={product?.main_image_url} inputMode="url" placeholder="https://..." />
            <FieldError state={state} name="main_image_url" />
          </Field>
          <Field label="추가 이미지 URL" hint="한 줄에 하나씩 또는 쉼표로 구분">
            <Textarea name="additional_image_urls" defaultValue={product?.additional_image_urls.join("\n")} rows={2} placeholder="https://image1.jpg, https://image2.jpg" />
          </Field>
          <Field label="검색어/태그" hint="쉼표로 구분 — 쇼츠 추천 매칭에 사용됩니다">
            <Input name="keywords" defaultValue={product?.keywords.join(",")} placeholder="수분,세럼,스킨케어,뷰티" />
          </Field>
        </div>
      </Card>

      {/* 배송 정보 */}
      <Card>
        <h2 className="mb-4 text-base font-bold">배송 정보</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="배송비 유형">
            <Select name="shipping_fee_type" defaultValue={product?.shipping_fee_type ?? "conditional"}>
              <option value="free">무료배송</option>
              <option value="fixed">유료배송(고정)</option>
              <option value="conditional">조건부무료</option>
            </Select>
          </Field>
          <Field label="배송비" hint="원">
            <Input type="number" inputMode="numeric" name="shipping_fee" min={0} defaultValue={product?.shipping_fee ?? 3000} />
          </Field>
          <Field label="무료배송 기준 금액" hint="원 · 조건부무료일 때 이 금액 이상이면 무료">
            <Input type="number" inputMode="numeric" name="free_shipping_from" min={0} defaultValue={product?.free_shipping_from ?? FREE_SHIPPING_FROM} />
          </Field>
          <Field label="배송 안내">
            <Input name="shipping_info" defaultValue={product?.shipping_info} placeholder="예: 3만원 이상 무료배송" />
          </Field>
        </div>
      </Card>

      {/* 진열/판매 상태 + 카페24 */}
      <Card>
        <h2 className="mb-4 text-base font-bold">진열 / 판매 / 카페24 연동</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="진열 상태">
            <Select name="display_status" defaultValue={product?.display_status ?? "displayed"}>
              <option value="displayed">진열함</option>
              <option value="hidden">진열안함</option>
            </Select>
          </Field>
          <Field label="판매 상태">
            <Select name="sell_status" defaultValue={product?.sell_status ?? "selling"}>
              <option value="selling">판매함</option>
              <option value="stopped">판매안함</option>
              <option value="soldout">품절</option>
            </Select>
          </Field>
        </div>
        <label className="mt-4 grid grid-cols-[auto_1fr] items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" name="sync_cafe24" defaultChecked={!product || product.cafe24_mode === "real"} className="h-5 w-5 shrink-0 rounded border-gray-300" />
          {product ? "저장하면서 카페24에도 반영" : "등록과 동시에 카페24에 연동"}
          <span className={cafe24Configured ? "col-start-2 text-green-600" : "col-start-2 text-gray-500"}>
            ({cafe24Configured ? "실제 연동 활성화됨" : "미리보기 모드 — 키 미설정"})
          </span>
        </label>
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SubmitButton className="shrink-0" size="lg">{product ? "수정 저장" : "상품 등록"}</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
