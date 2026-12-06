import { DocsShell } from '@/components/docs';

export const metadata = { title: 'Developer docs' };

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return <DocsShell>{children}</DocsShell>;
}
