'use client';

import { Notice, PageHeader, Section } from '@/components/ui';
import { pricingPlans } from '@/lib/mock-admin';

export default function PricingPage() {
  return (
    <>
      <PageHeader title="Pricing and fees" description="Plans merchants are on. Changes need super admin approval and apply from the next day." />
      <Notice kind="info">Sample data. This screen goes live once PayLab has a licensed bank partner and real KYC checks.</Notice>
      <Notice kind="info">Proposed prices from the blueprint. Confirm them against partner bank costs before going live.</Notice>
      <Section title="Plans" flush>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="th">Plan</th>
                <th className="th">Bank transfer and virtual accounts</th>
                <th className="th">Cards</th>
                <th className="th">Payouts (≤₦5k / ≤₦50k / above)</th>
                <th className="th">Monthly</th>
                <th className="th text-right">Merchants</th>
              </tr>
            </thead>
            <tbody>
              {pricingPlans.map((p) => (
                <tr key={p.name}>
                  <td className="td font-medium">{p.name}</td>
                  <td className="td">{p.transfer}</td>
                  <td className="td text-ink-soft">{p.card}</td>
                  <td className="td">{p.payouts}</td>
                  <td className="td">{p.monthly}</td>
                  <td className="td text-right">{p.merchants}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      <Section title="Margin rule">
        <p className="text-sm text-ink-soft">Price minus partner bank cost minus fraud and support allowance must stay above 0.3% per transaction.</p>
      </Section>
    </>
  );
}
