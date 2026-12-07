'use client';

import { DataTable, Notice, PageHeader, Pager, TableToolbar, useTable, type Column } from '@/components/ui';
import { LoadState } from '@/components/merchant-session';
import { useApi } from '@/lib/use-api';
import { dateTime } from '@/lib/format';

interface Row { id: string; actor_type: string; actor_id: string | null; actor_name: string | null; action: string; target: string | null; ip: string | null; created_at: string }

const columns: Column<Row>[] = [
  { key: 'at', header: 'When', render: (a) => <span className="text-ink-soft">{dateTime(a.created_at)}</span> },
  { key: 'actor', header: 'Who', render: (a) => a.actor_name ?? (a.actor_type === 'api_key' ? 'API key' : a.actor_type === 'system' ? 'System' : a.actor_type) },
  { key: 'action', header: 'Action', render: (a) => <span className="font-mono text-[13px]">{a.action}</span> },
  { key: 'target', header: 'Target', render: (a) => a.target ?? '-' },
  { key: 'ip', header: 'IP', render: (a) => <span className="font-mono text-xs text-ink-soft">{a.ip ?? '-'}</span> },
];

export default function AuditPage() {
  const { data, loading, error, reload } = useApi<{ chain_intact: boolean; data: Row[] }>('/admin/audit');
  const table = useTable(data?.data ?? [], { search: (a) => `${a.actor_name ?? ''} ${a.action} ${a.target ?? ''}` });
  return (
    <>
      <PageHeader title="Audit log" description="The latest 200 sign-ins, key changes, payouts and staff actions. Entries are hash-chained, so a changed or deleted entry is detected." />
      {data ? (
        <Notice kind={data.chain_intact ? 'good' : 'bad'}>
          {data.chain_intact ? 'Chain verified: no gaps or edits found.' : 'Chain broken: an entry was changed or removed. Escalate to the super admin.'}
        </Notice>
      ) : null}
      <section className="card overflow-hidden">
        <TableToolbar query={table.query} onQuery={table.setQuery} placeholder="Search person, action or target" />
        <LoadState loading={loading} error={error} empty={!table.total && 'Nothing recorded yet.'} onRetry={reload}>
          <DataTable columns={columns} rows={table.visible} />
          <Pager page={table.page} pages={table.pages} total={table.total} onPage={table.setPage} />
        </LoadState>
      </section>
    </>
  );
}
