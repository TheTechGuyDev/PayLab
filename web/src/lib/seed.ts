/** Small deterministic random generator so sample data is identical on every build. */
export function seeded(seed: number) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min: number, max: number) => Math.floor(next() * (max - min + 1)) + min,
    pick: <T,>(arr: readonly T[]): T => arr[Math.floor(next() * arr.length)],
  };
}

/** Sample data is anchored to this moment so screens never show future dates. */
export const NOW = Date.parse('2026-12-06T20:30:00+01:00');

export function minutesAgo(min: number): string {
  return new Date(NOW - min * 60_000).toISOString();
}

export const FIRST_NAMES = [
  'Chioma', 'Ibrahim', 'Funke', 'Emeka', 'Aisha', 'Tunde', 'Ngozi', 'Bola', 'Yusuf', 'Kemi',
  'Segun', 'Amaka', 'Musa', 'Zainab', 'Femi', 'Ifeoma', 'Dayo', 'Halima', 'Obinna', 'Tolu',
] as const;

export const LAST_NAMES = [
  'Okeke', 'Musa', 'Adeyemi', 'Obi', 'Bello', 'Bakare', 'Eze', 'Lawal', 'Abubakar', 'Ogunleye',
  'Nwosu', 'Danjuma', 'Olawale', 'Okafor', 'Suleiman', 'Ajayi',
] as const;

export const BANKS = [
  { code: '035', name: 'Wema Bank' },
  { code: '058', name: 'GTBank' },
  { code: '044', name: 'Access Bank' },
  { code: '033', name: 'UBA' },
  { code: '057', name: 'Zenith Bank' },
  { code: '011', name: 'First Bank' },
  { code: '232', name: 'Sterling Bank' },
  { code: '101', name: 'Providus Bank' },
  { code: '999992', name: 'OPay' },
  { code: '50515', name: 'Moniepoint MFB' },
] as const;
