'use client';

import { DataTable, type Column } from './ui';
import { LoadState } from './merchant-session';

/** A table fed by usePaged(), with loading, error, empty and "Load more" states. */
export function PagedTable<T extends { id: string }>({
  list,
  columns,
  empty,
  onRowClick,
}: {
  list: { rows: T[]; loading: boolean; error: string | null; reload: () => void; hasMore: boolean; loadMore: () => void; loadingMore: boolean };
  columns: Column<T>[];
  empty: string;
  onRowClick?: (row: T) => void;
}) {
  return (
    <LoadState loading={list.loading} error={list.error} empty={list.rows.length === 0 && empty} onRetry={list.reload}>
      <DataTable columns={columns} rows={list.rows} onRowClick={onRowClick} />
      {list.hasMore ? (
        <div className="flex justify-center p-4">
          <button type="button" className="btn-secondary btn-sm" disabled={list.loadingMore} onClick={list.loadMore}>
            {list.loadingMore ? 'Loading' : 'Load more'}
          </button>
        </div>
      ) : null}
    </LoadState>
  );
}
