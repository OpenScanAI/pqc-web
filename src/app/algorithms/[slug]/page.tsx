import Link from "next/link";
import { notFound } from "next/navigation";
import Nav from "@/components/nav";
import Footer from "@/components/footer";
import { ALGORITHMS, getAlgorithm } from "@/lib/algorithms";

export function generateStaticParams() {
  return ALGORITHMS.map((a) => ({ slug: a.slug }));
}

function Section({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h2 className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-[var(--text-muted)]">
        {title}
      </h2>
      <ul className="list-disc pl-4 text-sm leading-relaxed">
        {items.map((item, i) => (
          <li key={i} className="mb-2">{item}</li>
        ))}
      </ul>
    </div>
  );
}

export default async function AlgorithmDetail({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const alg = getAlgorithm(slug);
  if (!alg) notFound();

  return (
    <div className="min-h-[100dvh]">
      <Nav />
      <main className="mx-auto max-w-[860px] px-6 py-16">
        <Link href="/algorithms" className="font-mono text-xs text-[var(--text-muted)] hover:text-[var(--text)]">
          &lt;- Algorithm explorer
        </Link>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <h1 className="text-4xl font-semibold tracking-[-0.025em] md:text-5xl">{alg.name}</h1>
          {alg.standard && (
            <span className="rounded-full border border-[var(--accent)] px-3 py-1 font-mono text-xs text-[var(--accent)]">
              {alg.standard}
            </span>
          )}
        </div>
        <p className="mt-2 font-mono text-xs uppercase tracking-[0.15em] text-[var(--text-muted)]">
          {alg.kind}
        </p>
        <p className="mt-4 text-lg text-[var(--text-muted)]">{alg.tagline}</p>

        <div className="mt-10 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
          <h2 className="mb-3 text-xl font-semibold tracking-[-0.01em]">What it is</h2>
          <p className="text-sm leading-relaxed text-[var(--text-muted)]">{alg.what}</p>
          {alg.standardUrl && (
            <a
              href={alg.standardUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-block text-sm text-[var(--accent)] hover:underline"
            >
              Read the standard
            </a>
          )}
        </div>

        <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-2">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
            <Section title="Use cases" items={alg.useCases} />
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
            <Section title="Compatibility" items={alg.compatibility} />
          </div>
        </div>

        <div className="mt-8 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
          <Section title="Notes" items={alg.notes} />
        </div>
      </main>
      <Footer />
    </div>
  );
}
