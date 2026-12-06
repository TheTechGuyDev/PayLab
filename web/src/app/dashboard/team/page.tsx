'use client';

import { useState } from 'react';
import { Badge, DataTable, Field, Modal, Notice, PageHeader, Section, type Column } from '@/components/ui';
import { Avatar } from '@/components/shell';
import { roles, team } from '@/lib/mock-merchant';
import { dateTime } from '@/lib/format';

type Member = (typeof team)[number];

const columns: Column<Member>[] = [
  { key: 'name', header: 'Member', render: (m) => (
    <div className="flex items-center gap-3">
      <Avatar name={m.name} />
      <div>
        <div>{m.name}</div>
        <div className="text-xs text-ink-soft">{m.email}</div>
      </div>
    </div>
  ) },
  { key: 'role', header: 'Role', render: (m) => m.role },
  { key: '2fa', header: '2FA', render: (m) => <Badge status={m.twoFactor ? 'active' : 'pending'}>{m.twoFactor ? 'On' : 'Off'}</Badge> },
  { key: 'last', header: 'Last active', render: (m) => <span className="text-ink-soft">{dateTime(m.lastActive)}</span> },
];

export default function TeamPage() {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  return (
    <>
      <PageHeader
        title="Team"
        description="Invite people and choose what each person can do."
        actions={<button type="button" className="btn-primary" onClick={() => setOpen(true)}>Invite member</button>}
      />
      <section className="card overflow-hidden">
        <DataTable columns={columns} rows={team} />
      </section>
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
      <Modal open={open} title="Invite a team member" onClose={() => { setOpen(false); setSent(false); }}>
        {sent ? (
          <Notice kind="good">Invite sent. They must turn on 2FA before they can see money pages.</Notice>
        ) : (
          <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); setSent(true); }}>
            <Field label="Email"><input className="input" type="email" required /></Field>
            <Field label="Role">
              <select className="input">
                {roles.filter((r) => r.name !== 'Owner').map((r) => <option key={r.name}>{r.name}</option>)}
              </select>
            </Field>
            <button type="submit" className="btn-primary">Send invite</button>
          </form>
        )}
      </Modal>
    </>
  );
}
