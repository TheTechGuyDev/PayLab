'use client';

import { useState } from 'react';
import { Badge, DataTable, DetailRows, Field, Modal, Notice, PageHeader, Pager, TableToolbar, useTable, type Column } from '@/components/ui';
import { LoadState } from '@/components/merchant-session';
import { mutate, useApi } from '@/lib/use-api';
import { errorText } from '@/lib/api';
import { dateOnly, naira, number } from '@/lib/format';

interface Merchant {
  id: string;
  name: string;
  industry: string | null;
  status: string;
  kyc_tier: number;
  created_at: string;
  owner: string | null;
  volume_30d: number;
  payments_30d: number;
}

const columns: Column<Merchant>[] = [
  { key: 'name', header: 'Merchant', render: (m) => (
    <div>
      <div>{m.name}</div>
      <div className="text-xs text-ink-soft">{m.owner ?? 'No owner'}</div>
    </div>
  ) },
  { key: 'industry', header: 'Industry', render: (m) => m.industry ?? '-' },
  { key: 'tier', header: 'KYC tier', render: (m) => `Tier ${m.kyc_tier}` },
  { key: 'vol', header: 'Volume, 30 days', render: (m) => naira(m.volume_30d, { compact: true }), align: 'right' },
  { key: 'count', header: 'Payments', render: (m) => number(m.payments_30d), align: 'right' },
  { key: 'status', header: 'Status', render: (m) => <Badge status={m.status} /> },
];

const ACTIONS: { status: string; label: string; danger?: boolean }[] = [
  { status: 'active', label: 'Activate' },
  { status: 'restricted', label: 'Restrict' },
  { status: 'suspended', label: 'Suspend', danger: true },
];

export default function MerchantsPage() {
  const { data, loading, error, reload } = useApi<{ data: Merchant[] }>('/admin/merchants?mode=test');
  const table = useTable(data?.data ?? [], { search: (m) => `${m.name} ${m.owner ?? ''} ${m.industry ?? ''} |${m.status}|` });
  const [selected, setSelected] = useState<Merchant | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'good' | 'bad'; text: string } | null>(null);

  const close = () => {
    setSelected(null);
    setMsg(null);
    setNote('');
  };

  const change = async (status: string) => {
    if (!selected) return;
    setBusy(true);
    setMsg(null);
    try {
      await mutate(`/admin/merchants/${selected.id}/status`, { status, note: note.trim() || 'No reason given' }, { id: selected.id, status });
      setSelected({ ...selected, status });
      setMsg({ kind: 'good', text: `Status changed to ${status}. Recorded in the audit log.` });
      reload();
    } catch (e) {
      setMsg({ kind: 'bad', text: errorText(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Merchants" description="Every business on PayLab, from online shops to fintech apps, schools and ride-hailing platforms." />
      <section className="card overflow-hidden">
        <TableToolbar
          query={table.query}
          onQuery={table.setQuery}
          placeholder="Search merchant, owner or industry"
          filter={table.filter}
          onFilter={table.setFilter}
          filters={[
            { value: 'all', label: 'All statuses' },
            { value: 'active', label: 'Active' },
            { value: 'pending_kyc', label: 'Pending KYC' },
            { value: 'restricted', label: 'Restricted' },
            { value: 'suspended', label: 'Suspended' },
          ]}
        />
        <LoadState loading={loading} error={error} empty={!table.total && 'No merchants yet.'} onRetry={reload}>
          <DataTable columns={columns} rows={table.visible} onRowClick={setSelected} />
          <Pager page={table.page} pages={table.pages} total={table.total} onPage={table.setPage} />
        </LoadState>
      </section>

      <Modal open={!!selected} title={selected?.name ?? ''} onClose={close} side>
        {selected ? (
          <div className="flex flex-col gap-6">
            <Badge status={selected.status} />
            <DetailRows
              rows={[
                ['Owner', selected.owner ?? '-'],
                ['Industry', selected.industry ?? '-'],
                ['KYC tier', `Tier ${selected.kyc_tier}`],
                ['Volume, 30 days', naira(selected.volume_30d)],
                ['Payments, 30 days', number(selected.payments_30d)],
                ['Joined', dateOnly(selected.created_at)],
                ['Merchant ID', <span key="id" className="font-mono text-xs">{selected.id}</span>],
              ]}
            />
            <Field label="Reason for the change" hint="Saved in the audit log.">
              <input className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
            </Field>
            {msg ? <Notice kind={msg.kind}>{msg.text}</Notice> : null}
            <div className="grid grid-cols-3 gap-3">
              {ACTIONS.map((a) => (
                <button
                  key={a.status}
                  type="button"
                  className={a.danger ? 'btn-danger' : 'btn-secondary'}
                  disabled={busy || selected.status === a.status}
                  onClick={() => change(a.status)}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
