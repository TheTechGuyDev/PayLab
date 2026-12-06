'use client';

import { DataTable, Notice, PageHeader, Section, type Column } from '@/components/ui';
import { journal, ledgerAccounts } from '@/lib/mock-admin';
import { dateTime, naira } from '@/lib/format';

type Account = (typeof ledgerAccounts)[number] & { id: string };
type Entry = (typeof journal)[number];

const accountColumns: Column<Account>[] = [
  { key: 'code', header: 'Code', render: (a) => <span className="font-mono">{a.code}</span> },
  { key: 'name', header: 'Account', render: (a) => a.name },
  { key: 'kind', header: 'Type', render: (a) => <span className="text-ink-soft">{a.kind}</span> },
  { key: 'bal', header: 'Balance', render: (a) => naira(a.balance), align: 'right' },
];

const entryColumns: Column<Entry>[] = [
  { key: 'id', header: 'Entry', render: (e) => <span className="font-mono text-[13px]">{e.id}</span> },
  { key: 'event', header: 'Event', render: (e) => <span className="font-mono text-[13px]">{e.event}</span> },
  { key: 'src', header: 'Source', render: (e) => e.source },
  { key: 'dr', header: 'Debit', render: (e) => <span className="text-ink-soft">{e.debit}</span> },
  { key: 'cr', header: 'Credit', render: (e) => <span className="text-ink-soft">{e.credit}</span> },
  { key: 'amt', header: 'Amount', render: (e) => naira(e.amount), align: 'right' },
  { key: 'at', header: 'Posted', render: (e) => <span className="text-ink-soft">{dateTime(e.at)}</span> },
];

export default function LedgerPage() {
  const assets = ledgerAccounts.filter((a) => a.kind === 'Asset').reduce((s, a) => s + a.balance, 0);
  const owed = ledgerAccounts.filter((a) => a.kind !== 'Asset').reduce((s, a) => s + a.balance, 0);
  return (
    <>
      <PageHeader title="Ledger" description="Double-entry record of every naira. Entries are append-only: mistakes are fixed with a reversing entry, never edited." />
      <Notice kind={assets === owed ? 'good' : 'bad'}>
        Balanced: assets {naira(assets)} = merchant balances and revenue {naira(owed)}.
      </Notice>
      <Section title="Chart of accounts" flush>
        <DataTable columns={accountColumns} rows={ledgerAccounts.map((a) => ({ ...a, id: a.code }))} />
      </Section>
      <Section title="Latest journal entries" flush>
        <DataTable columns={entryColumns} rows={journal} />
      </Section>
    </>
  );
}
