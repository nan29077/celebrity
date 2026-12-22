import { notFound } from "next/navigation";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import EditBroadcastForm from "./EditBroadcastForm";

export default async function EditBroadcastPage(
  props: {
    params: Promise<{ broadcastId: string }>;
  }
) {
  const params = await props.params;
  const user = await requireRole("creator");
  const db = getDb();
  const broadcast = db.live_broadcasts?.find(
    (b) => b.id === params.broadcastId && b.creator_id === user.id
  );
  if (!broadcast) notFound();

  return (
    <div>
      <div className="mx-auto max-w-xl">
        <div className="ws-title mb-6 flex items-center gap-3">
          <Link href="/creator/live-commerce" className="text-gray-500 hover:text-accent-600">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </Link>
          <h1 className="text-lg font-bold text-gray-900">방송 수정</h1>
        </div>

        <EditBroadcastForm
          broadcastId={broadcast.id}
          initialTitle={broadcast.title}
          initialDescription={broadcast.description ?? ""}
          initialYoutubeUrl={broadcast.youtube_url}
        />
      </div>
    </div>
  );
}
