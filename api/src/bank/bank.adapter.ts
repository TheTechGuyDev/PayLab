import { Injectable } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { BANKS } from '../v1/banks';
import { errors } from '../common/errors';

/**
 * Everything PayLab needs from a partner bank. Live mode will add one class per
 * real partner implementing this interface; test mode uses SimulatorBank.
 */
export interface BankAdapter {
  readonly bankName: string;
  newAccountNumber(): string;
  nameEnquiry(bankCode: string, accountNumber: string): Promise<{ accountName: string }>;
  /** Outcome of an outgoing transfer, given how long ago it was sent. */
  transferStatus(t: { amount: number; accountNumber: string; sentAt: Date; now?: Date }): 'succeeded' | 'failed' | 'processing' | 'reversed';
}

export const TEST_NAMES: Record<string, string> = {
  '0000000001': 'Test Customer',
  '0000000008': 'Reversal Test',
};

/**
 * Simulated partner bank. Behaviour is driven by magic values documented in
 * /docs/test-mode so developers can reproduce every path on purpose.
 */
@Injectable()
export class SimulatorBank implements BankAdapter {
  readonly bankName = 'PayLab Test Bank';

  newAccountNumber() {
    return `99${randomInt(10_000_000, 99_999_999)}`;
  }

  async nameEnquiry(bankCode: string, accountNumber: string) {
    if (!BANKS.some((b) => b.code === bankCode)) throw errors.invalid('invalid_bank_code', `Unknown bank code ${bankCode}. Get codes from GET /v1/banks.`, 'bank_code');
    if (!/^\d{10}$/.test(accountNumber)) throw errors.invalid('invalid_account_number', 'Account number must be 10 digits.', 'account_number');
    if (accountNumber === '0000000009') throw errors.unprocessable('account_not_found', 'The bank could not find this account.', 'account_number');
    return { accountName: TEST_NAMES[accountNumber] ?? 'TEST BENEFICIARY' };
  }

  transferStatus({ amount, accountNumber, sentAt, now = new Date() }: { amount: number; accountNumber: string; sentAt: Date; now?: Date }) {
    const age = now.getTime() - sentAt.getTime();
    const tail = amount % 100;
    if (tail === 1) return 'failed';
    if (tail === 2 || tail === 3) return age >= 60_000 ? 'succeeded' : 'processing';
    if (accountNumber === '0000000008') return age >= 30_000 ? 'reversed' : 'succeeded';
    return 'succeeded';
  }
}
