import { DocsNav } from "@/components/marketing/docs-nav";

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="lg:sticky lg:top-20 lg:self-start">
        <p className="mb-2 hidden px-3 text-[12px] font-medium uppercase tracking-wide text-faint lg:block">Documentation</p>
        <DocsNav />
      </aside>
      <article className="prose-docs min-w-0 max-w-3xl">{children}</article>
    </div>
  );
}
