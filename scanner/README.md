# PQCScanX TLS Probe Service

A small Node 22+ HTTP service that runs the raw TLS probe engine from `src/lib/scan.ts` in a runtime with OpenSSL 3.5+.

## Why

Cloudflare Workers cannot open raw TLS connections with a pinned protocol version or key-exchange group. This service exposes the full probe engine so the Worker can call it when `SCANNER_URL` is configured.

## API

```bash
POST /probe
Authorization: Bearer $SCANNER_TOKEN
Content-Type: application/json

{
  "host": "example.com",
  "port": 443
}
```

Response:

```json
{
  "ok": true,
  "result": { /* ScanResult */ }
}
```

## Run locally

```bash
cd scanner
npm install
npm run dev
```

The service listens on `http://localhost:8788` by default. In production it runs with `tsx server.ts`.

## Environment variables

| Name | Description |
|------|-------------|
| `PORT` | HTTP port (default: `8788`) |
| `SCANNER_TOKEN` | Shared bearer token. Requests without it are rejected with 401. |
| `SCANNER_ALLOWED_ORIGINS` | Comma-separated list of origins for CORS (optional). |

## Deploy

### Docker

```bash
docker build -f scanner/Dockerfile -t pqcscanx-scanner .
docker run -p 8788:8788 -e SCANNER_TOKEN=$SCANNER_TOKEN pqcscanx-scanner
```

### Railway / Render

The top-level `railway.json` and `render.yaml` include a scanner service definition.

### Cloudflare Containers

Use the provided `Dockerfile` and bind `SCANNER_URL` in `wrangler.jsonc`.
