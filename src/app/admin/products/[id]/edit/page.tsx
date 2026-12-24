import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { PageHeader, LinkButton } from "@/components/ui";
import { buildCategoryTree } from "@/lib/commerce";
import { isCafe24Configured } from "@/lib/cafe24";
import { AdminProductForm } from "@/components/forms/admin-product-form";

export const dynamic = "force-dynamic";

export default async function AdminEditProductPage(props: { params: Promise<{ id: string }> }) {
  await requireRole("admin");
  const { id } = await props.params;
  const db = getDb();
  const product = db.products.find((p) => p.id === id);
  if (!product) notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        title="상품 수정"
        description="바꾼 가격과 수수료는 새 주문부터 적용됩니다. 이미 받은 주문은 그대로입니다."
        action={<LinkButton href="/admin/products" variant="outline" size="sm">목록으로</LinkButton>}
      />
      <AdminProductForm
        key={product.updated_at}
        product={product}
        categoryTree={buildCategoryTree(db.product_categories)}
        defaultCommission={db.settings.shorts_commerce_default_commission_rate ?? 10}
        cafe24Configured={isCafe24Configured(db.settings.cafe24)}
      />
    </div>
  );
}
