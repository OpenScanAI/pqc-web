import Nav from "@/components/nav";
import Footer from "@/components/footer";
import RpcScannerClient from "@/components/rpc-scanner-client";

export const metadata = {
  title: "RPC Scanner - PQCScanX",
  description:
    "Grade a blockchain RPC endpoint's post-quantum readiness: JSON-RPC network detection, TLS and certificate analysis, and NIST FIPS 203/204/205 checks.",
};

export default function RpcScannerPage() {
  return (
    <div className="min-h-[100dvh]">
      <Nav />
      <main className="mx-auto max-w-[1000px] px-6 py-16">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.28em] text-[var(--text-muted)]">
          Blockchain RPC Scanner
        </p>
        <h1 className="mb-4 text-4xl font-semibold tracking-[-0.025em] md:text-5xl">
          Scan an RPC endpoint
        </h1>
        <p className="mb-12 max-w-[65ch] text-[var(--text-muted)]">
          Identify the network behind a JSON-RPC endpoint and grade its post-quantum readiness: TLS versions and
          key exchange, certificate algorithms, HTTP security headers, and NIST FIPS 203/204/205 support — with
          the evidence for every claim.
        </p>
        <RpcScannerClient />
      </main>
      <Footer />
    </div>
  );
}
