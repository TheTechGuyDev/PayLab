'use client';

import { Badge, DataTable, PageHeader, Section, type Column } from '@/components/ui';
import { Avatar } from '@/components/shell';
import { staff, staffRoles } from '@/lib/mock-admin';
import { dateTime } from '@/lib/format';

type Row = (typeof staff)[number] & { id: string };

const columns: Column<Row>[] = [
  { key: 'name', header: 'Staff', render: (s) => (
    <div className="flex items-center gap-3">
      <Avatar name={s.name} />
      <div>
        <div>{s.name}</div>
        <div className="text-xs text-ink-soft">{s.email}</div>
      </div>
    </div>
  ) },
  { key: 'role', header: 'Role', render: (s) => s.role },
  { key: '2fa', header: '2FA', render: (s) => <Badge status={s.twoFactor ? 'active' : 'failed'}>{s.twoFactor ? 'On' : 'Off: blocked from money actions'}</Badge> },
  { key: 'last', header: 'Last active', render: (s) => <span className="text-ink-soft">{dateTime(s.lastActive)}</span> },
];

export default function StaffPage() {
  return (
    <>
      <PageHeader title="Staff and roles" description="PayLab team access. Every staff member needs 2FA to touch money or merchant data." actions={<button type="button" className="btn-primary">Invite staff</button>} />
      <section className="card overflow-hidden">
        <DataTable columns={columns} rows={staff.map((s) => ({ ...s, id: s.email }))} />
      </section>
      <Section title="Roles">
        <ul className="divide-y divide-line-soft text-sm">
          {staffRoles.map((r) => (
            <li key={r.name} className="flex flex-wrap justify-between gap-2 py-3">
              <span className="font-medium">{r.name}</span>
              <span className="text-ink-soft">{r.can}</span>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
