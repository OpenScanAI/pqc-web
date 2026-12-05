import http from "node:http";
import { URL } from "node:url";
import { scan, parseTarget, TargetRefusedError, ScannerUnavailableError } from "../src/lib/scan.js";
import type { ScanResult } from "../src/lib/scan.js";

const PORT = Number(process.env.PORT ?? 8788);
const TOKEN = process.env.SCANNER_TOKEN ?? "";
const ALLOWED_ORIGINS = new Set((process.env.SCANNER_ALLOWED_ORIGINS ?? "").split(",").filter(Boolean));

interface ProbeRequest {
  host: string;
  port?: number;
}

function send(res: http.ServerResponse, status: number, body: unknown) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(data),
  });
  res.end(data);
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function isAuthorized(req: http.IncomingMessage): boolean {
  if (!TOKEN) return true;
  const auth = req.headers.authorization ?? "";
  return auth === `Bearer ${TOKEN}` || auth === TOKEN;
}

function setCors(res: http.ServerResponse, origin?: string) {
  const allow = origin && ALLOWED_ORIGINS.has(origin) ? origin : "";
  if (allow) {
    res.setHeader("Access-Control-Allow-Origin", allow);
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
  }
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (req.method === "OPTIONS") {
    setCors(res, origin);
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method !== "POST" || new URL(req.url ?? "/", "http://localhost").pathname !== "/probe") {
    send(res, 404, { ok: false, error: "Not found" });
    return;
  }

  setCors(res, origin);

  if (!isAuthorized(req)) {
    send(res, 401, { ok: false, error: "Unauthorized" });
    return;
  }

  let body: ProbeRequest;
  try {
    const raw = await readBody(req);
    body = JSON.parse(raw) as ProbeRequest;
    if (!body.host || typeof body.host !== "string") {
      throw new Error("host is required");
    }
  } catch (err) {
    send(res, 400, { ok: false, error: err instanceof Error ? err.message : "Invalid request body" });
    return;
  }

  const port = body.port && Number.isFinite(body.port) ? body.port : 443;
  const target = `${body.host}:${port}`;

  try {
    const result: ScanResult = await scan(target);
    send(res, 200, { ok: true, result });
  } catch (err) {
    if (err instanceof TargetRefusedError) {
      send(res, 400, { ok: false, error: err.message });
      return;
    }
    if (err instanceof ScannerUnavailableError) {
      send(res, 503, { ok: false, error: err.message });
      return;
    }
    const message = err instanceof Error ? err.message : "Probe failed";
    send(res, 502, { ok: false, error: message });
  }
});

server.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`PQCScanX probe service listening on port ${PORT}`);
});
