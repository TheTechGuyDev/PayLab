import Link from 'next/link';
import { Logo } from './icons';

export function AuthCard({ title, sub, children, footer }: { title: string; sub: string; children: React.ReactNode; footer: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10">
      <Link href="/" aria-label="PayLab home" className="mb-8">
        <Logo />
      </Link>
      <div className="card w-full max-w-md p-8">
        <h1 className="font-display text-2xl font-semibold">{title}</h1>
        <p className="mt-1 text-sm text-ink-soft">{sub}</p>
        <div className="mt-6">{children}</div>
      </div>
      <p className="mt-6 text-sm text-ink-soft">{footer}</p>
    </div>
  );
}
