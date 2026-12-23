import type { GiftCardBrand } from "@/lib/service-payment/catalog";

type Props = {
  brands: GiftCardBrand[];
  selected: string;
  onChange: (key: string) => void;
};

export function GiftBrandPicker({ brands, selected, onChange }: Props) {
  const others = brands.slice(3);
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 font-bold text-gray-900">상품권 종류 선택</legend>
      <div className="grid items-center gap-x-3 min-[375px]:grid-cols-2">
        {brands.slice(0, 3).map(({ key, label }) => (
          <label key={key} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium text-gray-700">
            <input type="radio" name="gift-brand" value={key} checked={selected === key}
              onChange={() => onChange(key)} className="size-4 shrink-0 accent-accent-600" />
            <span className={selected === key ? "font-bold text-accent-700" : undefined}>{label}</span>
          </label>
        ))}
        {others.length > 0 && (
          <select
            aria-label="다른 상품권 종류"
            value={others.some(b => b.key === selected) ? selected : ""}
            onChange={event => onChange(event.target.value)}
            className="h-11 w-full min-w-0 rounded-xl border border-gray-200 bg-white px-2 text-sm font-medium text-gray-800 focus:border-accent-400"
          >
            <option disabled value="">다른 상품권</option>
            {others.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
          </select>
        )}
      </div>
      {!brands.length && <p className="text-sm text-gray-500">현재 사용 가능한 상품권이 없습니다.</p>}
    </fieldset>
  );
}
