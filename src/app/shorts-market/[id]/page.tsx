import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import { ShortsDetailClient } from "./_detail-client";

export default async function ShortsMarketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const db = getDb();
  const item = db.shorts_market_items?.find((i) => i.id === id && i.status === "approved");
  if (!item) notFound();

  return <ShortsDetailClient item={item} />;
}
