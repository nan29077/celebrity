import { notFound } from "next/navigation";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import EditBroadcastForm from "./EditBroadcastForm";

export default function EditBroadcastPage({
  params,
}: {
  params: { broadcastId: string };
}) {
  const user = requireRole("creator");
  const db = getDb();
  const broadcast = db.live_broadcasts?.find(
    (b) => b.id === params.broadcastId && b.creator_id === user.id
  );
  if (!broadcast) notFound();

  return (
    <div className="min-h-screen bg-gray-950 px-4 py-8">
      <div className="mx-auto max-w-xl">
        <div className="mb-6 flex items-center gap-3">
          <Link href="/creator/live-commerce" className="text-gray-400 hover:text-gray-200">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </Link>
          <h1 className="text-lg font-bold text-white">방송 수정</h1>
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
