import { formatStamp } from "@/lib/date";
import { requireAdmin } from "@/lib/auth";
import { auditLabel, auditTarget } from "@/lib/audit-labels";
import { getDb } from "@/lib/db";
import { PageHeader, Table, Td, EmptyState } from "@/components/ui";
import { nameOf } from "@/lib/queries";

export default async function AdminLogsPage() {
  await requireAdmin();
  const db = getDb();
  const logs = [...db.audit_logs].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).slice(0, 200);
  return (
    <div>
      <PageHeader title="감사 로그" description="관리자 및 주요 작업 기록 (최근 200건)" />
      {logs.length === 0 ? (
        <EmptyState title="로그가 없습니다" />
      ) : (
        <Table columns={["일시", "처리한 사람", "작업", "대상"]}>
          {logs.map((l) => (
            <tr key={l.id}>
              <Td className="text-xs text-gray-500">{formatStamp(l.created_at)}</Td>
              <Td>{l.actor_id ? nameOf(db, l.actor_id) : "시스템"}</Td>
              <Td className="font-medium text-gray-900">{auditLabel(l.action)}</Td>
              <Td className="text-gray-500">{auditTarget(l.target_table)}</Td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
