'use client';

import { DataTable, Notice, PageHeader, Pager, TableToolbar, useTable, type Column } from '@/components/ui';
import { auditLog } from '@/lib/mock-admin';
import { dateTime } from '@/lib/format';

type Row = (typeof auditLog)[number];

const columns: Column<Row>[] = [
  { key: 'at', header: 'When', render: (a) => <span className="text-ink-soft">{dateTime(a.at)}</span> },
  { key: 'actor', header: 'Who', render: (a) => a.actor },
  { key: 'action', header: 'Action', render: (a) => a.action },
  { key: 'target', header: 'Target', render: (a) => a.target },
  { key: 'ip', header: 'IP', render: (a) => <span className="font-mono text-xs text-ink-soft">{a.ip}</span> },
];

export default function AuditPage() {
  const table = useTable(auditLog, { search: (a) => `${a.actor} ${a.action} ${a.target}` });
  return (
    <>
      <PageHeader title="Audit log" description="Every admin and system action. Entries are hash-chained, so a changed or deleted entry is detected." />
      <Notice kind="good">Chain verified: no gaps or edits found.</Notice>
      <section className="card overflow-hidden">
        <TableToolbar query={table.query} onQuery={table.setQuery} placeholder="Search person, action or target" />
        <DataTable columns={columns} rows={table.visible} />
        <Pager page={table.page} pages={table.pages} total={table.total} onPage={table.setPage} />
      </section>
    </>
  );
}
