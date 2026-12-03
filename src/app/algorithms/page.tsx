import Link from "next/link";
import Nav from "@/components/nav";
import Footer from "@/components/footer";
import { ALGORITHMS } from "@/lib/algorithms";

export const metadata = { title: "Algorithm Explorer - PQCScanX" };

export default function AlgorithmsPage() {
  return (
    <div className="min-h-[100dvh]">
      <Nav />
      <main className="mx-auto max-w-[1100px] px-6 py-16">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.28em] text-[var(--text-muted)]">
          Algorithm explorer
        </p>
        <h1 className="mb-4 text-4xl font-semibold tracking-[-0.025em] md:text-5xl">
          The building blocks
        </h1>
        <p className="mb-12 max-w-[60ch] text-[var(--text-muted)]">
          What each algorithm does, where it is used, and how compatible it is with what you run today.
        </p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {ALGORITHMS.map((alg) => (
            <Link
              key={alg.slug}
              href={`/algorithms/${alg.slug}`}
              className="lift rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-7 hover:border-[var(--accent)]"
            >
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-lg font-semibold tracking-[-0.01em]">{alg.name}</h2>
                {alg.standard && (
                  <span className="rounded-full border border-[var(--border)] px-3 py-0.5 font-mono text-xs text-[var(--text-muted)]">
                    {alg.standard}
                  </span>
                )}
              </div>
              <p className="mt-1 font-mono text-xs uppercase tracking-[0.15em] text-[var(--text-muted)]">
                {alg.kind}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">{alg.tagline}</p>
            </Link>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
