'use client';

import { DataTable, Notice, PageHeader, Section, type Column } from '@/components/ui';
import { LoadState } from '@/components/merchant-session';
import { useApi } from '@/lib/use-api';
import { dateTime, naira } from '@/lib/format';

interface Account { id: string; kind: string; normal_side: 'debit' | 'credit'; business_id: string | null; business: string | null; balance: number }
interface Line { kind: string; direction: 'debit' | 'credit'; amount: number }
interface Entry { id: string; event_type: string; source_id: string; memo: string | null; created_at: string; lines: Line[] }
interface Ledger { balanced: boolean; accounts: Account[]; journal: Entry[]; mismatches: unknown[] }

const KIND: Record<string, string> = {
  merchant_pending: 'Pending balance',
  merchant_available: 'Available balance',
  merchant_reserve: 'Reserve (held)',
  bank_settlement: 'Partner bank settlement',
  payout_clearing: 'Payouts in flight',
  fee_revenue: 'PayLab fee revenue',
};
const kindName = (k: string) => KIND[k] ?? k;

const accountColumns: Column<Account>[] = [
  { key: 'owner', header: 'Owner', render: (a) => a.business ?? <span className="font-medium">PayLab</span> },
  { key: 'kind', header: 'Account', render: (a) => kindName(a.kind) },
  { key: 'side', header: 'Normal side', render: (a) => <span className="text-ink-soft">{a.normal_side === 'debit' ? 'Debit (asset)' : 'Credit (owed)'}</span> },
  { key: 'bal', header: 'Balance', render: (a) => naira(a.balance), align: 'right' },
];

const entryColumns: Column<Entry>[] = [
  { key: 'event', header: 'Event', render: (e) => <span className="font-mono text-[13px]">{e.event_type}</span> },
  { key: 'src', header: 'Source', render: (e) => <span className="font-mono text-xs text-ink-soft">{e.source_id}</span> },
  { key: 'lines', header: 'Postings', render: (e) => (
    <ul className="text-[13px]">
      {e.lines.map((l, i) => (
        <li key={i}>
          <span className={l.direction === 'debit' ? '' : 'pl-4'}>{l.direction === 'debit' ? 'Dr' : 'Cr'} {kindName(l.kind)}</span>{' '}
          <span className="text-ink-soft">{naira(l.amount)}</span>
        </li>
      ))}
    </ul>
  ) },
  { key: 'at', header: 'Posted', render: (e) => <span className="text-ink-soft">{dateTime(e.created_at)}</span> },
];

export default function LedgerPage() {
  const { data, loading, error, reload } = useApi<Ledger>('/admin/ledger?mode=test');
  const nonZero = (data?.accounts ?? []).filter((a) => a.balance !== 0);
  const assets = nonZero.filter((a) => a.normal_side === 'debit').reduce((s, a) => s + a.balance, 0);
  const owed = nonZero.filter((a) => a.normal_side === 'credit').reduce((s, a) => s + a.balance, 0);
  return (
    <>
      <PageHeader title="Ledger" description="Double-entry record of every naira, test mode. Entries are append-only: mistakes are fixed with a reversing entry, never edited." />
      <LoadState loading={loading} error={error} onRetry={reload}>
        {data ? (
          <>
            <Notice kind={data.balanced ? 'good' : 'bad'}>
              {data.balanced ? 'Balanced' : 'Not balanced'}: assets {naira(assets)}, owed to merchants and PayLab {naira(owed)}.
              {data.mismatches.length ? ` ${data.mismatches.length} accounts disagree with their postings.` : ''}
            </Notice>
            <Section title="Accounts with a balance" flush>
              <LoadState loading={false} error={null} empty={!nonZero.length && 'No money has moved yet.'}>
                <DataTable columns={accountColumns} rows={nonZero} />
              </LoadState>
            </Section>
            <Section title="Latest journal entries" flush>
              <LoadState loading={false} error={null} empty={!data.journal.length && 'No entries yet.'}>
                <DataTable columns={entryColumns} rows={data.journal} />
              </LoadState>
            </Section>
          </>
        ) : null}
      </LoadState>
    </>
  );
}
