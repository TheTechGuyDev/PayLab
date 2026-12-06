'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthCard } from '@/components/auth-card';
import { Field } from '@/components/ui';

const industries = [
  'E-commerce', 'SaaS / subscriptions', 'Marketplace', 'Fintech', 'Education', 'Logistics / ride-hailing',
  'Events / ticketing', 'NGO / charity', 'Other',
];

export default function SignupPage() {
  const router = useRouter();
  return (
    <AuthCard
      title="Create your PayLab account"
      sub="Start in test mode for free. Go live after business verification."
      footer={
        <>
          Already have an account?{' '}
          <Link href="/login/" className="font-medium text-brand hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          router.push('/dashboard/');
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name">
            <input className="input" required autoComplete="given-name" />
          </Field>
          <Field label="Last name">
            <input className="input" required autoComplete="family-name" />
          </Field>
        </div>
        <Field label="Business name">
          <input className="input" required autoComplete="organization" />
        </Field>
        <Field label="What does your business do?">
          <select className="input" required defaultValue="">
            <option value="" disabled>
              Choose one
            </option>
            {industries.map((i) => (
              <option key={i}>{i}</option>
            ))}
          </select>
        </Field>
        <Field label="Work email">
          <input className="input" type="email" required autoComplete="email" />
        </Field>
        <Field label="Password" hint="At least 12 characters.">
          <input className="input" type="password" minLength={12} required autoComplete="new-password" />
        </Field>
        <button type="submit" className="btn-primary w-full">
          Create account
        </button>
        <p className="text-xs text-ink-soft">By creating an account you agree to PayLab&apos;s terms and privacy policy.</p>
      </form>
    </AuthCard>
  );
}
