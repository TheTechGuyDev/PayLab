/**
 * PayLab pricing, all in kobo. One place so the API, docs and dashboard agree.
 * Proposed prices: confirm against partner bank costs before going live.
 */

const pct = (amount: number, rate: number, cap: number) => Math.min(Math.round(amount * rate), cap);

/** Checkout bank transfer (dynamic account): 1%, capped at ₦1,000. */
export const transferFee = (amount: number) => pct(amount, 0.01, 100_000);

/** Credit to a static virtual account: 1%, capped at ₦250. */
export const virtualAccountFee = (amount: number) => pct(amount, 0.01, 25_000);

/** Card (simulated until a card processor is connected): 1.5%, capped at ₦2,000. */
export const cardFee = (amount: number) => pct(amount, 0.015, 200_000);

/** Payouts: ₦10 up to ₦5,000, ₦20 up to ₦50,000, ₦40 above. */
export function payoutFee(amount: number) {
  if (amount <= 500_000) return 1_000;
  if (amount <= 5_000_000) return 2_000;
  return 4_000;
}

export const MIN_AMOUNT = 10_000; // ₦100
export const MAX_AMOUNT = 1_000_000_000; // ₦10m per transaction in test mode
