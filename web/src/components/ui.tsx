'use client';

import { useEffect, useMemo, useState } from 'react';
import { Icon, type IconName } from './icons';

/* ---------- Badges ---------- */

const tone: Record<string, string> = {
  successful: 'bg-brand-tint text-brand',
  succeeded: 'bg-brand-tint text-brand',
  paid: 'bg-brand-tint text-brand',
  delivered: 'bg-brand-tint text-brand',
  settled_to_balance: 'bg-brand-tint text-brand',
  paying: 'bg-warn-bg text-warn-ink',
  requires_review: 'bg-warn-bg text-warn-ink',
  partially_refunded: 'bg-info-bg text-info-ink',
  settled: 'bg-brand-tint text-brand',
  processed: 'bg-brand-tint text-brand',
  active: 'bg-brand-tint text-brand',
  healthy: 'bg-brand-tint text-brand',
  balanced: 'bg-brand-tint text-brand',
  closed: 'bg-[#EEF0F3] text-ink-soft',
  expired: 'bg-[#EEF0F3] text-ink-soft',
  inactive: 'bg-[#EEF0F3] text-ink-soft',
  low: 'bg-[#EEF0F3] text-ink-soft',
  pending: 'bg-warn-bg text-warn-ink',
  processing: 'bg-warn-bg text-warn-ink',
  pending_kyc: 'bg-warn-bg text-warn-ink',
  review: 'bg-warn-bg text-warn-ink',
  needs_review: 'bg-warn-bg text-warn-ink',
  degraded: 'bg-warn-bg text-warn-ink',
  medium: 'bg-warn-bg text-warn-ink',
  investigating: 'bg-warn-bg text-warn-ink',
  open: 'bg-info-bg text-info-ink',
  held: 'bg-warn-bg text-warn-ink',
  restricted: 'bg-warn-bg text-warn-ink',
  failed: 'bg-bad-bg text-bad-ink',
  reversed: 'bg-bad-bg text-bad-ink',
  suspended: 'bg-bad-bg text-bad-ink',
  high: 'bg-bad-bg text-bad-ink',
  refunded: 'bg-info-bg text-info-ink',
  static: 'bg-info-bg text-info-ink',
  dynamic: 'bg-[#F1ECFB] text-[#5B3BA8]',
};

const labels: Record<string, string> = {
  requires_review: 'Needs review',
  partially_refunded: 'Part refunded',
  settled_to_balance: 'To balance',
  pending_kyc: 'Pending KYC',
  needs_review: 'Needs review',
  review: 'In review',
};

export function Badge({ status, children }: { status: string; children?: React.ReactNode }) {
  const text = children ?? labels[status] ?? status.charAt(0).toUpperCase() + status.slice(1);
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${tone[status] ?? 'bg-[#EEF0F3] text-ink-soft'}`}>
      {text}
    </span>
  );
}

/* ---------- Layout pieces ---------- */

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-[26px] font-semibold leading-tight">{title}</h1>
        {description ? <p className="mt-1 max-w-2xl text-sm text-ink-soft">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
    </header>
  );
}

export function StatCard({ label, value, note, tone: t }: { label: string; value: string; note?: string; tone?: 'good' | 'bad' }) {
  return (
    <div className="card p-5">
      <p className="text-[13px] text-ink-soft">{label}</p>
      <p className={`mt-2 font-display text-[26px] font-semibold ${t === 'bad' ? 'text-bad-ink' : ''}`}>{value}</p>
      {note ? <p className={`mt-1.5 text-[13px] ${t === 'good' ? 'text-brand' : 'text-ink-soft'}`}>{note}</p> : null}
    </div>
  );
}

export function Section({ title, action, children, flush }: { title: string; action?: React.ReactNode; children: React.ReactNode; flush?: boolean }) {
  return (
    <section className={`card ${flush ? 'overflow-hidden' : 'p-5'}`}>
      <div className={`flex items-center justify-between gap-3 ${flush ? 'px-4 pb-2 pt-4' : 'mb-4'}`}>
        <h2 className="text-base font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Notice({ kind = 'warn', children }: { kind?: 'warn' | 'info' | 'good' | 'bad'; children: React.ReactNode }) {
  const cls = {
    warn: 'bg-warn-bg text-warn-ink',
    info: 'bg-info-bg text-info-ink',
    good: 'bg-brand-tint text-brand-dark',
    bad: 'bg-bad-bg text-bad-ink',
  }[kind];
  return (
    <div role="status" className={`rounded-lg px-4 py-3 text-sm ${cls}`}>
      {children}
    </div>
  );
}

/* ---------- Table ---------- */

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  align?: 'right';
  className?: string;
}

export function DataTable<T extends { id: string }>({
  columns,
  rows,
  onRowClick,
  empty = 'Nothing here yet.',
}: {
  columns: Column<T>[];
  rows: T[];
  onRowClick?: (row: T) => void;
  empty?: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={`th ${c.align === 'right' ? 'text-right' : ''}`}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td className="td text-center text-ink-soft" colSpan={columns.length}>
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr
                key={row.id}
                className={onRowClick ? 'cursor-pointer hover:bg-canvas' : ''}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
              >
                {columns.map((c) => (
                  <td key={c.key} className={`td ${c.align === 'right' ? 'text-right' : ''} ${c.className ?? ''}`}>
                    {c.key === columns[0].key && onRowClick ? (
                      <button
                        type="button"
                        className="text-left hover:underline"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRowClick(row);
                        }}
                      >
                        {c.render(row)}
                      </button>
                    ) : (
                      c.render(row)
                    )}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

/** Client-side search, filter and paging for sample data. */
export function useTable<T>(rows: T[], opts: { search: (row: T) => string; pageSize?: number }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(0);
  const size = opts.pageSize ?? 12;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      const hay = opts.search(row).toLowerCase();
      const okQuery = !q || hay.includes(q);
      const okFilter = filter === 'all' || hay.includes(`|${filter}|`);
      return okQuery && okFilter;
    });
  }, [rows, query, filter, opts]);

  useEffect(() => setPage(0), [query, filter]);

  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const visible = filtered.slice(page * size, page * size + size);
  return { query, setQuery, filter, setFilter, page, setPage, pages, visible, total: filtered.length };
}

export function TableToolbar({
  query,
  onQuery,
  placeholder,
  filters,
  filter,
  onFilter,
  extra,
}: {
  query: string;
  onQuery: (v: string) => void;
  placeholder: string;
  filters?: { value: string; label: string }[];
  filter?: string;
  onFilter?: (v: string) => void;
  extra?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 px-4 pb-3 pt-4">
      <label className="relative min-w-[220px] flex-1">
        <span className="sr-only">Search</span>
        <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
        <input className="input pl-9" placeholder={placeholder} value={query} onChange={(e) => onQuery(e.target.value)} />
      </label>
      {filters && onFilter ? (
        <label className="flex items-center gap-2 text-sm text-ink-soft">
          <span className="sr-only">Filter</span>
          <select className="input w-auto pr-8" value={filter} onChange={(e) => onFilter(e.target.value)}>
            {filters.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {extra}
    </div>
  );
}

export function Pager({ page, pages, total, onPage }: { page: number; pages: number; total: number; onPage: (p: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-ink-soft">
      <span>{total} results</span>
      <div className="flex items-center gap-2">
        <button type="button" className="btn-secondary btn-sm" disabled={page === 0} onClick={() => onPage(page - 1)}>
          Previous
        </button>
        <span>
          Page {page + 1} of {pages}
        </span>
        <button type="button" className="btn-secondary btn-sm" disabled={page >= pages - 1} onClick={() => onPage(page + 1)}>
          Next
        </button>
      </div>
    </div>
  );
}

/* ---------- Modal and drawer ---------- */

export function Modal({
  open,
  title,
  onClose,
  children,
  side = false,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  side?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" className="absolute inset-0 bg-[#0F1720]/40" onClick={onClose} />
      <div
        className={
          side
            ? 'relative ml-auto flex h-full w-full max-w-md flex-col overflow-y-auto bg-white shadow-xl'
            : 'relative m-auto flex max-h-[90vh] w-[calc(100%-32px)] max-w-lg flex-col overflow-y-auto rounded-xl bg-white shadow-xl'
        }
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-base font-semibold">{title}</h2>
          <button type="button" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-canvas" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function DetailRows({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="divide-y divide-line-soft">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 py-3 text-sm">
          <dt className="text-ink-soft">{k}</dt>
          <dd className="text-right font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ---------- Tabs ---------- */

export function Tabs({ tabs, active, onChange }: { tabs: { id: string; label: string }[]; active: string; onChange: (id: string) => void }) {
  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={active === t.id}
          onClick={() => onChange(t.id)}
          className={`-mb-px whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium ${
            active === t.id ? 'border-brand text-brand' : 'border-transparent text-ink-soft hover:text-ink'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Charts ---------- */

export function BarChart({
  data,
  highlight,
  label,
  format,
}: {
  data: { label: string; value: number }[];
  highlight?: number;
  label: string;
  format: (v: number) => string;
}) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div role="img" aria-label={label}>
      <div className="flex h-44 items-end gap-2 border-b border-line sm:gap-3">
        {data.map((d, i) => (
          <div key={i} className="group relative flex h-full flex-1 items-end">
            <div
              className={`w-full rounded-t-md ${i === highlight ? 'bg-brand' : 'bg-brand-bar group-hover:bg-brand-bright/60'}`}
              style={{ height: `${Math.max(3, (d.value / max) * 100)}%` }}
            />
            <span className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-ink px-2 py-1 text-[11px] text-white group-hover:block">
              {format(d.value)}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 text-xs text-ink-soft sm:gap-3">
        {data.map((d, i) => (
          <span key={i} className="flex-1 text-center">
            {d.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------- Misc ---------- */

export function CopyField({ label, value, secret }: { label: string; value: string; secret?: boolean }) {
  const [shown, setShown] = useState(!secret);
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <p className="label">{label}</p>
      <div className="flex items-center gap-2">
        <code className="flex h-11 flex-1 items-center overflow-x-auto rounded-lg border border-line bg-canvas px-3 font-mono text-[13px]">
          {shown ? value : '•'.repeat(Math.min(value.length, 32))}
        </code>
        {secret ? (
          <button type="button" className="btn-secondary btn-sm h-11" onClick={() => setShown((s) => !s)} aria-label={shown ? 'Hide key' : 'Show key'}>
            <Icon name="eye" size={16} />
          </button>
        ) : null}
        <button
          type="button"
          className="btn-secondary btn-sm h-11"
          onClick={() => {
            navigator.clipboard?.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          <Icon name={copied ? 'check' : 'copy'} size={16} />
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-ink-soft">{hint}</span> : null}
    </label>
  );
}

export function NavIcon({ name }: { name: IconName }) {
  return <Icon name={name} size={18} />;
}
