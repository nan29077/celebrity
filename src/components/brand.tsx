import { BRAND_NAME } from "@/lib/brand";

export function Brand() {
  return (
    <span className="crevio-brand">
      <img src="/favicon.svg?crevio" width="44" height="44" alt="" />
      {BRAND_NAME}
    </span>
  );
}
