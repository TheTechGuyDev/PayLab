'use client';

import { Badge, DataTable, PageHeader, Section, type Column } from '@/components/ui';
import { Avatar } from '@/components/shell';
import { DemoBanner, LoadState } from '@/components/merchant-session';
import { useApi } from '@/lib/use-api';
import { roles } from '@/lib/mock-merchant';
import type { Page } from '@/lib/types';

interface Member { id: string; first_name: string; last_name: string; email: string; role: string; two_factor_enabled: boolean }

const columns: Column<Member>[] = [
  { key: 'name', header: 'Member', render: (m) => (
    <div className="flex items-center gap-3">
      <Avatar name={`${m.first_name} ${m.last_name}`} />
      <div>
        <div>{m.first_name} {m.last_name}</div>
        <div className="text-xs text-ink-soft">{m.email}</div>
      </div>
    </div>
  ) },
  { key: 'role', header: 'Role', render: (m) => <span className="capitalize">{m.role}</span> },
  { key: '2fa', header: '2FA', render: (m) => <Badge status={m.two_factor_enabled ? 'active' : 'pending'}>{m.two_factor_enabled ? 'On' : 'Off'}</Badge> },
];

export default function TeamPage() {
  const team = useApi<Page<Member>>('/dashboard/data/test/team');
  return (
    <>
      <PageHeader title="Team" description="People who can sign in to this business, and what each role can do." />
      <DemoBanner />
      <section className="card overflow-hidden">
        <LoadState loading={team.loading} error={team.error}>
          <DataTable columns={columns} rows={team.data?.data ?? []} />
        </LoadState>
      </section>
      <p className="text-sm text-ink-soft">Inviting team members by email arrives with live mode. Until then, each test account has one owner.</p>
      <Section title="Roles">
        <ul className="divide-y divide-line-soft text-sm">
          {roles.map((r) => (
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
