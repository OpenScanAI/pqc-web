# PQCScanX

Post-quantum TLS readiness scanner, live at <https://pq.openscan.ai>. Enter a domain and PQCScanX checks whether it negotiates hybrid post-quantum key exchange (X25519MLKEM768), which TLS versions it accepts, and what certificate it serves. It then grades the result and lists what to fix. The site also has an algorithm explorer, a PQC intelligence feed and a migration roadmap.

## How scanning works

| Runtime | Engine | What is measured |
|---|---|---|
| Node (`next start`, Railway, Render) | Raw TLS probes in `src/lib/scan.ts` (needs OpenSSL 3.5+) | TLS 1.0–1.3, default/forced X25519 and X25519MLKEM768 handshakes, certificate, edge |
| Cloudflare Workers (production) | [Cloudflare Radar PQ API](https://developers.cloudflare.com/api/resources/radar/subresources/post_quantum/subresources/tls/methods/support) | Default key exchange and Radar's TLS bug flags; everything else is shown as "not measured" |

Every target goes through the SSRF guard (`src/lib/ip.ts`): the host is resolved once, every address must be public, and probes connect only to a checked address. Results are cached for 5 minutes per target.

## Develop

```bash
npm ci
npm run dev        # http://localhost:3000
npm test           # vitest + fast-check property tests
npm run lint
```

Preview the Workers build locally:

```bash
npm run cf-build
npx wrangler dev
```

## Configuration

| Variable | Where | Purpose |
|---|---|---|
| `CLOUDFLARE_RADAR_TOKEN` | Worker secret (`npx wrangler secret put CLOUDFLARE_RADAR_TOKEN`) | Cloudflare API token with **Radar: Read**. Without it, scans on Workers return 503. |
| `SCANNER_URL`, `SCANNER_TOKEN` | Worker secrets; `SCANNER_TOKEN` also set on the Node host | Optional. Base URL of a Node deployment (Railway/Render, `next start`) that serves `POST /api/probe`. When both are set the Worker runs the full TLS probe there (versions, groups, certificate) and uses Radar only as a cross-check; on any failure it falls back to Radar. Set `SCANNER_TOKEN` on the Node host to enable `/api/probe`. |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | Worker secret / env | Optional AI analyst (`/api/ai`). |
| `SCAN_HISTORY_DIR` | Node only | Directory for the JSON scan history (default `.scan-history`). History does not persist on Workers yet: see OpenScanAI/pqc-web#4. |

## Deploy

Merges to `main` are built and deployed by Cloudflare Workers Builds (`npm run cf-build`, Worker `pq`). Keep `next` on a version that `@opennextjs/cloudflare` supports: Next 16.5.0 breaks every route (opennextjs/opennextjs-cloudflare#1530), so `next` is pinned to 16.4.6.

## Roadmap

Feature gaps found by comparing with other scanners are tracked as issues labelled [`gap-audit`](https://github.com/OpenScanAI/pqc-web/issues?q=label%3Agap-audit).

## Scan history on Cloudflare (D1)

History uses a D1 database when a binding named `DB` exists on the Worker, and a JSON file under `.scan-history/` otherwise (local `next dev`).

```bash
npx wrangler d1 create pqcscanx-history          # note the database_id
# add to wrangler.jsonc: "d1_databases": [{ "binding": "DB", "database_name": "pqcscanx-history", "database_id": "<id>" }]
npx wrangler d1 migrations apply pqcscanx-history --remote   # needs "migrations_dir": "migrations" (the default)
```
