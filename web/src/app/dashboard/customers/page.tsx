'use client';

import { useState } from 'react';
import { DetailRows, Modal, PageHeader, type Column } from '@/components/ui';
import { DemoBanner, LoadState, useSession } from '@/components/merchant-session';
import { PagedTable } from '@/components/list';
import { useApi, usePaged } from '@/lib/use-api';
import type { Customer } from '@/lib/types';
import { dateOnly, naira } from '@/lib/format';
import { session } from '@/lib/api';

const columns: Column<Customer>[] = [
  { key: 'email', header: 'Email', render: (c) => c.email },
  { key: 'name', header: 'Name', render: (c) => c.name ?? <span className="text-ink-soft">-</span> },
  { key: 'phone', header: 'Phone', render: (c) => c.phone ?? <span className="text-ink-soft">-</span> },
  { key: 'since', header: 'Customer since', render: (c) => <span className="text-ink-soft">{dateOnly(c.created_at)}</span> },
];

function CustomerDetail({ id }: { id: string }) {
  const { base } = useSession();
  const c = useApi<Customer>(session.isDemo() ? null : `${base}/customers/${id}`);
  return (
    <LoadState loading={c.loading && !session.isDemo()} error={c.error}>
      {c.data ? (
        <DetailRows
          rows={[
            ['Payments', String(c.data.payments ?? 0)],
            ['Total paid', naira(c.data.total_paid ?? 0)],
          ]}
        />
      ) : null}
    </LoadState>
  );
}

export default function CustomersPage() {
  const { base } = useSession();
  const list = usePaged<Customer>(`${base}/customers?limit=25`);
  const [selected, setSelected] = useState<Customer | null>(null);

  return (
    <>
      <PageHeader title="Customers" description="People who have paid you. PayLab creates a customer the first time an email pays you." />
      <DemoBanner />
      <section className="card overflow-hidden">
        <PagedTable list={list} columns={columns} onRowClick={setSelected} empty="No customers yet." />
      </section>
      <Modal open={!!selected} title={selected?.name ?? selected?.email ?? ''} onClose={() => setSelected(null)} side>
        {selected ? (
          <div className="flex flex-col gap-4">
            <DetailRows
              rows={[
                ['Email', selected.email],
                ['Phone', selected.phone ?? '-'],
                ['Customer since', dateOnly(selected.created_at)],
                ['Customer ID', <span key="id" className="font-mono text-xs">{selected.id}</span>],
                ...(session.isDemo() ? ([['Total paid', naira(selected.total_paid ?? 0)]] as [string, string][]) : []),
              ]}
            />
            {!session.isDemo() ? <CustomerDetail id={selected.id} /> : null}
          </div>
        ) : null}
      </Modal>
    </>
  );
}
