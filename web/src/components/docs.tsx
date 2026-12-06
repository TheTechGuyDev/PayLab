'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useState } from 'react';
import { Icon, Logo } from './icons';
import { docs, groups, type Block, type DocPage } from '@/lib/docs/content';
import { LANGS, samples, type Lang } from '@/lib/docs/samples';

/* ---------- Inline text: `code`, **bold**, [link](href) ---------- */

export function Inline({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g).filter(Boolean);
  return (
    <>
      {parts.map((p, i) => {
        if (p.startsWith('`')) return <code key={i} className="rounded bg-canvas px-1.5 py-0.5 font-mono text-[0.88em]">{p.slice(1, -1)}</code>;
        if (p.startsWith('**')) return <strong key={i} className="font-semibold">{p.slice(2, -2)}</strong>;
        const m = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (m) return <Link key={i} href={m[2]} className="font-medium text-brand hover:underline">{m[1]}</Link>;
        return <span key={i}>{p}</span>;
      })}
    </>
  );
}

/* ---------- Code with language tabs ---------- */

const LangContext = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: 'cURL', setLang: () => {} });

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('cURL');
  useEffect(() => {
    try {
      const saved = localStorage.getItem('paylab-doc-lang') as Lang | null;
      if (saved && LANGS.includes(saved)) setLangState(saved);
    } catch {
      /* ignore */
    }
  }, []);
  const setLang = (l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem('paylab-doc-lang', l);
    } catch {
      /* ignore */
    }
  };
  return <LangContext.Provider value={{ lang, setLang }}>{children}</LangContext.Provider>;
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="flex items-center gap-1.5 rounded px-2 py-1 text-xs text-[#AAB4C2] hover:bg-white/10 hover:text-white"
      onClick={() => {
        navigator.clipboard?.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      <Icon name={done ? 'check' : 'copy'} size={13} />
      {done ? 'Copied' : 'Copy'}
    </button>
  );
}

export function CodeTabs({ codes }: { codes: Partial<Record<Lang, string>> }) {
  const { lang, setLang } = useContext(LangContext);
  const available = LANGS.filter((l) => codes[l]);
  const active = available.includes(lang) ? lang : available[0];
  const code = codes[active] ?? '';
  return (
    <div className="overflow-hidden rounded-xl bg-side">
      <div className="flex items-center justify-between gap-2 border-b border-side-rule px-2">
        <div role="tablist" className="flex overflow-x-auto">
          {available.map((l) => (
            <button
              key={l}
              type="button"
              role="tab"
              aria-selected={l === active}
              onClick={() => setLang(l)}
              className={`whitespace-nowrap px-3 py-2.5 text-xs font-medium ${l === active ? 'text-white shadow-[inset_0_-2px_0_#12A37A]' : 'text-[#8B96A5] hover:text-white'}`}
            >
              {l}
            </button>
          ))}
        </div>
        <CopyButton text={code} />
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-relaxed text-[#E6EDF3]">{code}</pre>
    </div>
  );
}

function Snippet({ code, title }: { code: string; title?: string }) {
  return (
    <div className="overflow-hidden rounded-xl bg-side">
      <div className="flex items-center justify-between border-b border-side-rule px-4 py-1.5">
        <span className="text-xs text-[#8B96A5]">{title ?? ''}</span>
        <CopyButton text={code} />
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-relaxed text-[#E6EDF3]">{code}</pre>
    </div>
  );
}

const methodTone: Record<string, string> = {
  GET: 'bg-info-bg text-info-ink',
  POST: 'bg-brand-tint text-brand',
  PATCH: 'bg-warn-bg text-warn-ink',
  DELETE: 'bg-bad-bg text-bad-ink',
};

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

function BlockView({ b }: { b: Block }) {
  switch (b.t) {
    case 'p':
      return <p className="leading-7 text-ink"><Inline text={b.text} /></p>;
    case 'h2':
      return <h2 id={slugify(b.text)} className="scroll-mt-24 pt-4 font-display text-xl font-semibold">{b.text}</h2>;
    case 'list': {
      const Tag = b.ordered ? 'ol' : 'ul';
      return (
        <Tag className={`flex flex-col gap-2 pl-6 leading-7 ${b.ordered ? 'list-decimal' : 'list-disc'}`}>
          {b.items.map((it, i) => <li key={i}><Inline text={it} /></li>)}
        </Tag>
      );
    }
    case 'code':
      return <CodeTabs codes={samples(b.call)} />;
    case 'multi':
      return <CodeTabs codes={b.codes} />;
    case 'snippet':
      return <Snippet code={b.code} title={b.title} />;
    case 'note': {
      const cls = { info: 'bg-info-bg text-info-ink', warn: 'bg-warn-bg text-warn-ink', good: 'bg-brand-tint text-brand-dark' }[b.kind];
      return <div className={`rounded-lg px-4 py-3 text-sm leading-6 ${cls}`}><Inline text={b.text} /></div>;
    }
    case 'table':
      return (
        <div className="overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full">
            <thead><tr>{b.head.map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody>
              {b.rows.map((r, i) => (
                <tr key={i}>{r.map((c, j) => <td key={j} className="td whitespace-normal align-top"><Inline text={c} /></td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'endpoint':
      return (
        <section id={slugify(`${b.method} ${b.path}`)} className="scroll-mt-24 border-t border-line pt-8">
          <div className="flex flex-wrap items-center gap-3">
            <span className={`rounded px-2 py-1 font-mono text-xs font-semibold ${methodTone[b.method]}`}>{b.method}</span>
            <code className="font-mono text-[15px] font-semibold">{b.path}</code>
          </div>
          <p className="mt-2 text-ink-soft"><Inline text={b.summary} /></p>
          <div className="mt-5 grid gap-6 xl:grid-cols-2">
            <div className="min-w-0">
              {b.params?.length ? (
                <>
                  <h3 className="mb-2 text-sm font-semibold">Parameters</h3>
                  <ul className="divide-y divide-line-soft rounded-xl border border-line bg-white">
                    {b.params.map(([name, type, req, desc]) => (
                      <li key={name} className="px-4 py-3 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                          <code className="font-mono font-semibold">{name}</code>
                          <span className="text-xs text-ink-soft">{type}</span>
                          {req ? <span className="rounded bg-bad-bg px-1.5 text-[11px] font-medium text-bad-ink">required</span> : null}
                        </div>
                        <p className="mt-1 text-ink-soft"><Inline text={desc} /></p>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="text-sm text-ink-soft">No parameters.</p>
              )}
            </div>
            <div className="flex min-w-0 flex-col gap-3">
              <CodeTabs codes={samples(b.call)} />
              <Snippet title="Response" code={b.response} />
            </div>
          </div>
        </section>
      );
  }
}

export function DocArticle({ page }: { page: DocPage }) {
  const idx = docs.findIndex((d) => d.slug === page.slug);
  const prev = docs[idx - 1];
  const next = docs[idx + 1];
  return (
    <article className="flex min-w-0 flex-col gap-5">
      <p className="text-sm font-medium text-brand">{page.group}</p>
      <h1 className="-mt-3 font-display text-3xl font-semibold leading-tight">{page.title}</h1>
      <p className="text-lg leading-8 text-ink-soft">{page.lead}</p>
      {page.blocks.map((b, i) => <BlockView key={i} b={b} />)}
      <nav aria-label="Pager" className="mt-8 flex justify-between gap-4 border-t border-line pt-6 text-sm">
        {prev ? <Link href={`/docs/${prev.slug}/`} className="text-brand hover:underline">← {prev.title}</Link> : <span />}
        {next ? <Link href={`/docs/${next.slug}/`} className="text-right text-brand hover:underline">{next.title} →</Link> : <span />}
      </nav>
    </article>
  );
}

/* ---------- Layout ---------- */

export function DocsShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  useEffect(() => setOpen(false), [pathname]);
  const current = pathname.replace(/\/$/, '').split('/').pop();
  const match = (d: DocPage) => !q || `${d.title} ${d.lead} ${d.group}`.toLowerCase().includes(q.toLowerCase());

  return (
    <LangProvider>
      <div className="min-h-screen bg-white">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button type="button" className="grid h-11 w-11 place-items-center rounded-lg hover:bg-canvas lg:hidden" onClick={() => setOpen(true)} aria-label="Open docs menu">
              <Icon name="menu" />
            </button>
            <Link href="/docs/" aria-label="PayLab docs home"><Logo sub="Developer docs" /></Link>
          </div>
          <nav aria-label="Top" className="flex items-center gap-2">
            <Link href="/dashboard/developers/" className="btn-secondary hidden sm:inline-flex">Get test keys</Link>
            <Link href="/dashboard/" className="btn-primary">Dashboard</Link>
          </nav>
        </header>
        <div className="mx-auto flex max-w-[1400px]">
          <nav
            aria-label="Docs"
            className={`fixed inset-y-0 left-0 z-40 w-72 overflow-y-auto border-r border-line bg-white px-4 py-6 transition-transform lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)] lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}
          >
            <div className="mb-4 flex items-center justify-between lg:hidden">
              <span className="font-semibold">Docs</span>
              <button type="button" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-canvas" onClick={() => setOpen(false)} aria-label="Close menu"><Icon name="close" /></button>
            </div>
            <label className="relative mb-5 block">
              <span className="sr-only">Search docs</span>
              <Icon name="search" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
              <input className="input h-10 pl-9" placeholder="Search docs" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
            {groups.map((g) => {
              const items = docs.filter((d) => d.group === g && match(d));
              if (!items.length) return null;
              return (
                <div key={g} className="mb-5">
                  <p className="mb-1.5 px-3 text-xs font-semibold uppercase tracking-wide text-ink-soft">{g}</p>
                  {items.map((d) => (
                    <Link
                      key={d.slug}
                      href={`/docs/${d.slug}/`}
                      aria-current={current === d.slug ? 'page' : undefined}
                      className={`block rounded-lg px-3 py-2 text-sm ${current === d.slug || (current === 'docs' && d.slug === 'introduction') ? 'bg-brand-tint font-medium text-brand' : 'text-ink hover:bg-canvas'}`}
                    >
                      {d.title.split(':')[0]}
                    </Link>
                  ))}
                </div>
              );
            })}
          </nav>
          {open ? <button type="button" aria-label="Close menu" className="fixed inset-0 z-30 bg-[#0F1720]/40 lg:hidden" onClick={() => setOpen(false)} /> : null}
          <main className="min-w-0 flex-1 px-4 py-10 sm:px-10">
            <div className="mx-auto max-w-5xl">{children}</div>
          </main>
        </div>
      </div>
    </LangProvider>
  );
}
