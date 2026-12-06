import { notFound } from 'next/navigation';
import { DocArticle } from '@/components/docs';
import { docs } from '@/lib/docs/content';

export const dynamicParams = false;

export function generateStaticParams() {
  return docs.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = docs.find((d) => d.slug === slug);
  return { title: page ? `${page.title} · Docs` : 'Docs' };
}

export default async function DocPageRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = docs.find((d) => d.slug === slug);
  if (!page) notFound();
  return <DocArticle page={page} />;
}
