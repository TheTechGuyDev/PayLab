/** All money in PayLab is stored in kobo (1 naira = 100 kobo). */
export function naira(kobo: number, opts: { compact?: boolean } = {}): string {
  const value = kobo / 100;
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (opts.compact) {
    if (abs >= 1_000_000_000) return `${sign}₦${(abs / 1_000_000_000).toFixed(1)}bn`;
    if (abs >= 1_000_000) return `${sign}₦${(abs / 1_000_000).toFixed(1)}m`;
    if (abs >= 1_000) return `${sign}₦${(abs / 1_000).toFixed(1)}k`;
  }
  return `${sign}₦${abs.toLocaleString('en-NG', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

// Fixed time zone so the static build and the browser print the same text.
const TZ = 'Africa/Lagos';

export function dateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-NG', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: TZ,
  });
}

export function dateOnly(iso: string): string {
  return new Date(iso).toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: TZ,
  });
}

export function timeOnly(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit', timeZone: TZ });
}

export function number(n: number): string {
  return n.toLocaleString('en-NG');
}

export function maskAccount(acct: string): string {
  return `••••${acct.slice(-4)}`;
}

export function percent(n: number, digits = 1): string {
  return `${n.toFixed(digits)}%`;
}
