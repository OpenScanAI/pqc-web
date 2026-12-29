import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Nav from "@/components/nav";
import Footer from "@/components/footer";
import { getScan } from "@/lib/history";

// Always read the store at request time: scans are created after the build.
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const scan = await getScan((await params).id);
  if (!scan) return { title: "Report not found - PQCScanX" };
  const title = `${scan.target}: grade ${scan.grade} - PQCScanX`;
  const description = `Post-quantum readiness of ${scan.target}: ${scan.label}, score ${scan.score}/100.`;
  return { title, description, openGraph: { title, description, type: "article" }, twitter: { card: "summary", title, description } };
}

interface Assessment {
  summary: string;
  drop: string[];
  upgrade: string[];
  later: string[];
  fine: string[];
  level?: string;
  compliance?: Array<{ framework: string; status: string; failed: string[]; unknown: string[] }>;
}

function List({ title, items }: { title: string; items: string[] }) {
  if (!items?.length) return null;
  return (
    <div className="mb-6">
      <h2 className="mb-2 font-mono text-xs uppercase tracking-[0.2em] text-[var(--text-muted)]">{title}</h2>
      <ul className="list-disc pl-4 text-sm leading-relaxed">
        {items.map((t, i) => <li key={i} className="mb-1">{t}</li>)}
      </ul>
    </div>
  );
}

export default async function ReportPage({ params }: Params) {
  const { id } = await params;
  const scan = await getScan(id);
  if (!scan) notFound();
  const a = (scan.data as { assessment?: Assessment }).assessment;
  const host = scan.target.replace(/:443$/, "").replace(/#.*$/, "");

  return (
    <div className="min-h-[100dvh]">
      <Nav />
      <main className="mx-auto max-w-[860px] px-6 py-16">
        <Link href="/reports" className="font-mono text-xs text-[var(--text-muted)] hover:text-[var(--text)]">&lt;- Reports</Link>
        <h1 className="mt-4 text-3xl font-semibold tracking-[-0.02em]">{scan.target}</h1>
        <p className="mt-1 font-mono text-xs text-[var(--text-muted)]">Scanned {new Date(scan.scannedAt).toUTCString()}</p>
        <div className="my-8 flex items-center gap-6">
          <span className="font-mono text-6xl font-extrabold">{scan.grade}</span>
          <div>
            <strong className="block text-xl">{scan.label}</strong>
            <span className="font-mono text-sm text-[var(--text-muted)]">{scan.score}/100{a?.level ? ` · level ${a.level}` : ""}</span>
          </div>
        </div>
        {a && (
          <>
            <p className="mb-8 max-w-[65ch] text-[var(--text-muted)]">{a.summary}</p>
            <List title="Turn off" items={a.drop} />
            <List title="Upgrade" items={a.upgrade} />
            <List title="Later" items={a.later} />
            <List title="Already fine" items={a.fine} />
            {a.compliance && a.compliance.length > 0 && (
              <List title="Policy frameworks" items={a.compliance.map((c) => `${c.framework}: ${c.status}`)} />
            )}
          </>
        )}
        <p className="mt-8 text-sm">
          Download: {(["json", "sarif", "csv", "html", "cbom"] as const).map((f, i) => (
            <span key={f}>{i > 0 && " · "}<a className="underline" href={`/api/history/${id}?format=${f}`}>{f.toUpperCase()}</a></span>
          ))}
        </p>
        {!scan.kind && (
          <>
            <h2 className="mb-2 mt-8 font-mono text-xs uppercase tracking-[0.2em] text-[var(--text-muted)]">Badge</h2>
            <pre className="overflow-x-auto rounded-lg bg-[var(--bg-elevated)] p-3 font-mono text-xs">{`![PQC readiness](https://pq.openscan.ai/badge/${host}.svg)`}</pre>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
