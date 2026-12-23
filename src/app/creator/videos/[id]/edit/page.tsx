import { notFound } from "next/navigation";
import { requirePartner } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { LinkButton, PageHeader } from "@/components/ui";
import { NewVideoForm } from "@/components/forms/new-video-form";

export default async function EditVideoPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const user = await requirePartner();
  const db = getDb();
  const video = db.videos.find((v) => v.id === id && v.creator_id === user.id);
  if (!video || !["available", "pending_review", "rejected"].includes(video.status)) notFound();
  const categories = db.categories
    .filter((c) => c.is_active || c.id === video.category_id)
    .map((c) => ({ id: c.id, name: c.name, platform: c.platform }));

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="독점 영상 수정" description="팔리기 전까지 내용과 가격을 고칠 수 있습니다."
        action={<LinkButton href="/creator/videos" variant="outline">독점 영상 목록</LinkButton>} />
      {video.status === "rejected" && video.reject_reason && <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">반려 사유: {video.reject_reason}</p>}
      <NewVideoForm categories={categories} video={video} reviewed={video.status === "available" && !db.settings.video_auto_approve} />
    </div>
  );
}
