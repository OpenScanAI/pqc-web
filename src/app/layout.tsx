import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PQCScanX - Post-Quantum TLS Readiness",
  description:
    "PQCScanX grades a domain's post-quantum cryptography readiness by probing its public HTTPS/TLS handshake.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
