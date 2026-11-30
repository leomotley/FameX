import { PageHeader } from "@/components/admin/page-header";
import { AdminPagination } from "@/components/admin/pagination";
import { ListControls } from "@/components/admin/list-controls";
import { listState } from "@/lib/admin-list";
import { formatDateTime } from "@/lib/format";
import { prisma } from "@/lib/db";

const sortOptions = [
  { value: "createdAt", dir: "desc" as const, label: "Newest first" },
  { value: "createdAt", dir: "asc" as const, label: "Oldest first" },
  { value: "action", dir: "asc" as const, label: "Action, A to Z" },
];

export default async function AdminLogsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; sort?: string; dir?: string; size?: string }>;
}) {
  const state = listState(await searchParams, "createdAt");
  const sort = sortOptions.some((item) => item.value === state.sort) ? state.sort : "createdAt";
  const listStateValue = { ...state, sort };
  const where = state.q
    ? { OR: [{ action: { contains: state.q } }, { target: { contains: state.q } }, { detail: { contains: state.q } }, { actorId: { contains: state.q } }] }
    : {};
  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { [sort]: state.dir },
      skip: (state.page - 1) * state.size,
      take: state.size,
    }),
    prisma.auditLog.count({ where }),
  ]);
  const path = "/admin/logs";
  return (
    <section>
      <PageHeader title="Logs" count={total} />
      <ListControls path={path} state={listStateValue} sortOptions={sortOptions} searchLabel="Search actions, targets or detail" />
      <div className="mt-4 overflow-x-auto rounded-[16px] border border-line">
        <table className="w-full min-w-[48rem] text-left text-sm">
          <thead className="border-b border-line bg-surface text-ink-muted">
            <tr>
              <th className="px-3 py-3 font-medium">When</th>
              <th className="px-3 py-3 font-medium">Action</th>
              <th className="px-3 py-3 font-medium">Target</th>
              <th className="px-3 py-3 font-medium">Detail</th>
              <th className="px-3 py-3 font-medium">Actor</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id} className="border-b border-line last:border-0 hover:bg-surface/70">
                <td className="whitespace-nowrap px-3 py-3 text-ink-muted">{formatDateTime(log.createdAt)}</td>
                <td className="px-3 py-3 font-medium">{log.action}</td>
                <td className="max-w-[12rem] truncate px-3 py-3">{log.target}</td>
                <td className="max-w-[18rem] truncate px-3 py-3 text-ink-muted">{log.detail || "—"}</td>
                <td className="max-w-[10rem] truncate px-3 py-3 text-ink-muted">{log.actorId || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {logs.length === 0 ? <p className="mt-4 text-ink-muted">No audit entries yet.</p> : null}
      <AdminPagination path={path} state={listStateValue} total={total} />
    </section>
  );
}
