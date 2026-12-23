import { notFound } from "next/navigation";
import { LinkButton, PageHeader } from "@/components/ui";
import { requirePartner } from "@/lib/auth";
import { getDb } from "@/lib/db";
import EditBroadcastForm from "./EditBroadcastForm";

export default async function EditBroadcastPage(
  props: {
    params: Promise<{ broadcastId: string }>;
  }
) {
  const params = await props.params;
  const user = await requirePartner();
  const db = getDb();
  const broadcast = db.live_broadcasts?.find(
    (b) => b.id === params.broadcastId && b.creator_id === user.id
  );
  if (!broadcast) notFound();

  return (
    <div>
      <div className="mx-auto max-w-xl">
        <PageHeader
          title="방송 수정"
          description={broadcast.title}
          action={<LinkButton href="/creator/live-commerce" variant="outline">방송 목록</LinkButton>}
        />

        <EditBroadcastForm
          broadcastId={broadcast.id}
          initialTitle={broadcast.title}
          initialDescription={broadcast.description ?? ""}
          initialYoutubeUrl={broadcast.youtube_url}
          hasRecording={!!broadcast.replay_url && !broadcast.youtube_url}
        />
      </div>
    </div>
  );
}
