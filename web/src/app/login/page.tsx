'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AuthCard } from '@/components/auth-card';
import { Field, Notice } from '@/components/ui';

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<'password' | 'otp'>('password');

  return (
    <AuthCard
      title={step === 'password' ? 'Sign in to PayLab' : 'Enter your 2FA code'}
      sub={step === 'password' ? 'Welcome back.' : 'Open your authenticator app and enter the 6-digit code.'}
      footer={
        <>
          New to PayLab?{' '}
          <Link href="/signup/" className="font-medium text-brand hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (step === 'password') setStep('otp');
          else router.push('/dashboard/');
        }}
      >
        {step === 'password' ? (
          <>
            <Field label="Email">
              <input className="input" type="email" autoComplete="email" required defaultValue="owner@adestores.example" />
            </Field>
            <Field label="Password">
              <input className="input" type="password" autoComplete="current-password" required defaultValue="demo-password" />
            </Field>
          </>
        ) : (
          <>
            <Field label="Authentication code">
              <input className="input tracking-[0.4em]" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required placeholder="123456" defaultValue="123456" />
            </Field>
            <Notice kind="info">Preview only: any 6 digits work until the backend is connected.</Notice>
          </>
        )}
        <button type="submit" className="btn-primary w-full">
          {step === 'password' ? 'Continue' : 'Verify and sign in'}
        </button>
      </form>
    </AuthCard>
  );
}
