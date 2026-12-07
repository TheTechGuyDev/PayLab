'use client';

import { Badge, DataTable, PageHeader, Section, type Column } from '@/components/ui';
import { Avatar } from '@/components/shell';
import { LoadState } from '@/components/merchant-session';
import { useApi } from '@/lib/use-api';

interface Row { id: string; first_name: string; last_name: string; email: string; staff_role: string; totp_enabled: boolean }

const ROLES: { id: string; name: string; can: string }[] = [
  { id: 'super_admin', name: 'Super admin', can: 'Everything, including staff access' },
  { id: 'compliance', name: 'Compliance', can: 'Merchant status, held payment decisions' },
  { id: 'operations', name: 'Operations', can: 'Held payment decisions, webhook resends' },
  { id: 'support', name: 'Support', can: 'Read only' },
];
const roleName = (id: string) => ROLES.find((r) => r.id === id)?.name ?? id;

const columns: Column<Row>[] = [
  { key: 'name', header: 'Staff', render: (s) => (
    <div className="flex items-center gap-3">
      <Avatar name={`${s.first_name} ${s.last_name}`} />
      <div>
        <div>{s.first_name} {s.last_name}</div>
        <div className="text-xs text-ink-soft">{s.email}</div>
      </div>
    </div>
  ) },
  { key: 'role', header: 'Role', render: (s) => roleName(s.staff_role) },
  { key: '2fa', header: '2FA', render: (s) => <Badge status={s.totp_enabled ? 'active' : 'failed'}>{s.totp_enabled ? 'On' : 'Off'}</Badge> },
];

export default function StaffPage() {
  const { data, loading, error, reload } = useApi<{ data: Row[] }>('/admin/staff');
  return (
    <>
      <PageHeader title="Staff and roles" description="PayLab team access. Staff are added from the server with the make-staff script, so nobody can grant themselves access from the web." />
      <section className="card overflow-hidden">
        <LoadState loading={loading} error={error} empty={!data?.data.length && 'No staff yet.'} onRetry={reload}>
          <DataTable columns={columns} rows={data?.data ?? []} />
        </LoadState>
      </section>
      <Section title="Roles">
        <ul className="divide-y divide-line-soft text-sm">
          {ROLES.map((r) => (
            <li key={r.id} className="flex flex-wrap justify-between gap-2 py-3">
              <span className="font-medium">{r.name}</span>
              <span className="text-ink-soft">{r.can}</span>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
