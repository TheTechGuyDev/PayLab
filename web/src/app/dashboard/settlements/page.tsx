'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Badge, Notice, PageHeader, StatCard, type Column } from '@/components/ui';
import { Icon } from '@/components/icons';
import { DemoBanner, useSession } from '@/components/merchant-session';
import { PagedTable } from '@/components/list';
import { mutate, useApi, usePaged } from '@/lib/use-api';
import { errorText } from '@/lib/api';
import type { Settlement, Summary } from '@/lib/types';
import { dateTime, maskAccount, naira, number } from '@/lib/format';
import { downloadCsv } from '@/lib/csv';

const columns: Column<Settlement>[] = [
  { key: 'date', header: 'Date', render: (s) => dateTime(s.created_at) },
  { key: 'count', header: 'Payments', render: (s) => number(s.payments), align: 'right' },
  { key: 'amount', header: 'Amount', render: (s) => <span className="font-medium">{naira(s.amount)}</span>, align: 'right' },
  { key: 'status', header: 'Status', render: (s) => <Badge status={s.status} /> },
  { key: 'paid', header: 'Paid to bank', render: (s) => <span className="text-ink-soft">{s.paid_at ? dateTime(s.paid_at) : '-'}</span> },
];

export default function SettlementsPage() {
  const { base, mode } = useSession();
  const list = usePaged<Settlement>(`${base}/settlements?limit=25`);
  const summary = useApi<Summary>(`${base}/summary`);
  const [msg, setMsg] = useState<{ kind: 'good' | 'bad'; text: string } | null>(null);
  const acct = summary.data?.settlement_account;

  async function runNow() {
    setMsg(null);
    try {
      const r = await mutate<{ data: Settlement[] }>(`${base}/test/settlements/run`, {}, { data: [] });
      setMsg({ kind: 'good', text: r.data.length ? `Settled ${naira(r.data[0].amount)}.` : 'Nothing to settle right now.' });
      list.reload();
      summary.reload();
    } catch (e) {
      setMsg({ kind: 'bad', text: errorText(e) });
    }
  }

  return (
    <>
      <PageHeader
        title="Settlements"
        description={acct ? `Every day at 5:00 pm PayLab sends your pending balance to ${acct.account_name} ${maskAccount(acct.account_number)}.` : 'Every day at 5:00 pm PayLab moves your pending balance to available. Add a bank account to have it paid out automatically.'}
        actions={
          <>
            {mode === 'test' ? <button type="button" className="btn-secondary" onClick={runNow}>Run test settlement now</button> : null}
            <button
              type="button"
              className="btn-secondary"
              disabled={!list.rows.length}
              onClick={() => downloadCsv('paylab-settlements.csv', ['Date', 'Payments', 'Amount (NGN)', 'Status', 'Paid'], list.rows.map((s) => [s.created_at, s.payments, s.amount / 100, s.status, s.paid_at ?? '']))}
            >
              <Icon name="download" size={16} />
              Download statement
            </button>
          </>
        }
      />
      <DemoBanner />
      {msg ? <Notice kind={msg.kind}>{msg.text}</Notice> : null}
      <section className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Next settlement" value={summary.data ? naira(summary.data.balances.pending) : '...'} note="Today at 5:00 pm" />
        <StatCard label="Available now" value={summary.data ? naira(summary.data.balances.available) : '...'} />
        <div className="card p-5">
          <p className="text-[13px] text-ink-soft">Settlement account</p>
          {acct ? <p className="mt-2 text-base font-semibold">{acct.account_name} {maskAccount(acct.account_number)}</p> : <Link href="/dashboard/settings/?tab=settlement" className="mt-2 inline-block font-medium text-brand hover:underline">Add a bank account</Link>}
        </div>
      </section>
      <section className="card overflow-hidden">
        <PagedTable list={list} columns={columns} empty="No settlements yet. They run daily once you have succeeded payments." />
      </section>
    </>
  );
}
