// Port of tls_pq_check.py to Node.js built-in tls module.
// Requires Node with OpenSSL 3.5+ for hybrid group probing (X25519MLKEM768).
import tls from "node:tls";
import net from "node:net";
import https from "node:https";
import dns from "node:dns/promises";
import ipaddr from "./ip";

export interface VersionResult {
  status: "accepted" | "rejected" | "unreachable" | "unclear" | "unmeasured";
  detail?: string;
}

export interface HandshakeResult {
  ok: boolean;
  /** False when this probe could not be run on the current runtime. */
  measured?: boolean;
  protocol?: string;
  cipher?: string;
  group?: string;
}

export interface ScanResult {
  target: string;
  versions: Record<string, VersionResult>;
  handshake: HandshakeResult;
  classicalOnly: HandshakeResult;
  hybridOnly: HandshakeResult;
  certSig: string;
  issuer: string;
  validTo: string;
  edge: string;
  error?: string;
  /** Which engine produced the result. */
  source?: "tls-probe" | "radar";
  /** Checks the engine could not run. Shown to the user. */
  limitations?: string[];
}

/** The scanner cannot produce a real result on this deployment. */
export class ScannerUnavailableError extends Error {}

// Cloudflare Workers expose node:tls only as a thin wrapper over connect():
// no rejectUnauthorized, no TLS version pinning and no group selection.
// Every probe then fails, so the raw-TLS scanner must not run there.
export function isWorkersRuntime(): boolean {
  return (
    typeof navigator !== "undefined" &&
    (navigator as { userAgent?: string }).userAgent === "Cloudflare-Workers"
  );
}

const RADAR_URL = "https://api.cloudflare.com/client/v4/radar/post_quantum/tls/support";

interface RadarSupport {
  host: string;
  kex: number;
  kexName: string;
  pq: boolean;
  bugs?: Record<string, boolean>;
}

async function radarScan(pin: Pinned, port: number, target: string): Promise<ScanResult> {
  const { host } = pin;
  const token = process.env.CLOUDFLARE_RADAR_TOKEN;
  if (!token) {
    throw new ScannerUnavailableError(
      "The scanner is not configured on this deployment. Set CLOUDFLARE_RADAR_TOKEN to enable it."
    );
  }
  const query = port === 443 ? host : `${host}:${port}`;
  // Edge detection does not depend on Radar: start it now.
  const edgePromise = detectEdge(pin, port);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  let body: { success?: boolean; result?: RadarSupport; errors?: Array<{ message?: string }> };
  try {
    const res = await fetch(`${RADAR_URL}?host=${encodeURIComponent(query)}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
    body = (await res.json().catch(() => ({}))) as typeof body;
    const authFailed = /auth/i.test(body.errors?.[0]?.message ?? "");
    if (res.status === 401 || res.status === 403 || authFailed) {
      throw new ScannerUnavailableError("The scanner credentials were rejected. Check CLOUDFLARE_RADAR_TOKEN.");
    }
  } finally {
    clearTimeout(timer);
  }
  const r = body.result;
  if (!body.success || !r) {
    throw new Error(body.errors?.[0]?.message || "The post-quantum check failed for this host.");
  }

  const unmeasured: VersionResult = { status: "unmeasured" };
  const edge = await edgePromise;
  const bugs = Object.entries(r.bugs ?? {})
    .filter(([, v]) => v)
    .map(([k]) => k);
  return {
    target,
    versions: {
      "TLS 1.0": unmeasured,
      "TLS 1.1": unmeasured,
      "TLS 1.2": unmeasured,
      "TLS 1.3": { status: "accepted", detail: "Key exchange negotiated by Cloudflare Radar" },
    },
    handshake: { ok: true, protocol: "TLSv1.3", group: r.kexName || undefined },
    classicalOnly: { ok: false, measured: false, group: "X25519" },
    hybridOnly: { ok: r.pq, measured: r.pq, group: "X25519MLKEM768" },
    certSig: "",
    issuer: "",
    validTo: "",
    edge,
    source: "radar",
    limitations: [
      "Key exchange measured by Cloudflare Radar. TLS 1.0-1.2 support, forced-group probes and certificate details were not measured.",
      ...(bugs.length ? [`Radar reported TLS implementation issues: ${bugs.join(", ")}.`] : []),
    ],
  };
}

const TIMEOUT_MS = 9000;
// Edge detection only reads response headers. /robots.txt is a static file on
// almost every site; "/" often renders a dynamic page and took over 1 s on
// github.com, which was most of a scan's time.
const EDGE_PATH = "/robots.txt";
const EDGE_TIMEOUT_MS = 3000;

/** True for ML-KEM (and draft Kyber) key exchange groups, hybrid or pure. */
export function isPq(group?: string): boolean {
  if (!group) return false;
  const g = group.toUpperCase();
  return g.includes("MLKEM") || g.includes("KYBER");
}

/** A host name plus the address that passed the SSRF check. Probes dial `addr` only. */
export interface Pinned {
  host: string;
  addr: string;
}

export interface ProtocolConfig {
  scheme: string;
  implicitTls: boolean;
  startTlsCommand?: string;
  startTlsReady?: RegExp;
}

export const PROTOCOLS: Record<string, ProtocolConfig> = {
  https: { scheme: "https", implicitTls: true },
  smtps: { scheme: "smtps", implicitTls: true },
  imaps: { scheme: "imaps", implicitTls: true },
  pop3s: { scheme: "pop3s", implicitTls: true },
  ldaps: { scheme: "ldaps", implicitTls: true },
  postgres: { scheme: "postgres", implicitTls: true },
  smtp: { scheme: "smtp", implicitTls: false, startTlsCommand: "EHLO pqcscanx\r\nSTARTTLS\r\n", startTlsReady: /^220 / },
  imap: { scheme: "imap", implicitTls: false, startTlsCommand: "a001 STARTTLS\r\n", startTlsReady: /^a001 OK / },
  pop3: { scheme: "pop3", implicitTls: false, startTlsCommand: "STLS\r\n", startTlsReady: /^\+OK / },
};

const ALLOWED_PORTS: Record<string, Set<number>> = {
  https: new Set([443, 8443]),
  smtp: new Set([25, 587, 2525]),
  smtps: new Set([465, 8465]),
  imap: new Set([143]),
  imaps: new Set([993]),
  pop3: new Set([110]),
  pop3s: new Set([995]),
  ldaps: new Set([636]),
  postgres: new Set([5432]),
};

function readUntil(socket: net.Socket, pattern: RegExp, timeoutMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    let buffer = "";
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("STARTTLS response timeout"));
    }, timeoutMs);
    const onData = (data: Buffer) => {
      buffer += data.toString("utf8");
      if (pattern.test(buffer)) {
        cleanup();
        resolve(buffer);
      }
    };
    const onError = (err: Error) => {
      cleanup();
      reject(err);
    };
    const onTimeout = () => {
      cleanup();
      reject(new Error("STARTTLS response timeout"));
    };
    const cleanup = () => {
      clearTimeout(timer);
      socket.off("data", onData);
      socket.off("error", onError);
      socket.off("timeout", onTimeout);
    };
    socket.on("data", onData);
    socket.once("error", onError);
    socket.once("timeout", onTimeout);
  });
}

async function runStartTls(socket: net.Socket, protocol: ProtocolConfig): Promise<void> {
  const command = protocol.startTlsCommand;
  const ready = protocol.startTlsReady;
  if (!command || !ready) return;
  await new Promise<void>((resolve, reject) => {
    socket.write(command, (err) => (err ? reject(err) : resolve()));
  });
  await readUntil(socket, ready, TIMEOUT_MS);
}

function connect(
  pin: Pinned,
  opts: tls.ConnectionOptions,
  protocol: ProtocolConfig = PROTOCOLS.https
): Promise<tls.TLSSocket> {
  return new Promise((resolve, reject) => {
    // Dial the checked address, never the name: a second DNS lookup could
    // return a private address (DNS rebinding). The name goes in SNI only.
    if (ipaddr.isPrivate(pin.addr)) {
      reject(new Error("refused: private address"));
      return;
    }

    if (protocol.implicitTls) {
      const socket = tls.connect({ rejectUnauthorized: false, ...opts, host: pin.addr, servername: pin.host }, () => {
        resolve(socket);
      });
      socket.setTimeout(TIMEOUT_MS);
      socket.once("timeout", () => {
        socket.destroy();
        reject(new Error("timeout"));
      });
      socket.once("error", (err) => reject(err));
      return;
    }

    const plain = new net.Socket();
    plain.setTimeout(TIMEOUT_MS);
    plain.connect(opts.port ?? 443, pin.addr, async () => {
      try {
        await runStartTls(plain, protocol);
        const secure = tls.connect({ rejectUnauthorized: false, ...opts, host: pin.addr, servername: pin.host, socket: plain }, () => {
          resolve(secure);
        });
        secure.setTimeout(TIMEOUT_MS);
        secure.once("timeout", () => {
          secure.destroy();
          reject(new Error("timeout"));
        });
        secure.once("error", (err) => reject(err));
      } catch (err) {
        plain.destroy();
        reject(err);
      }
    });
    plain.once("error", (err) => reject(err));
    plain.once("timeout", () => {
      plain.destroy();
      reject(new Error("timeout"));
    });
  });
}

async function probeVersion(
  pin: Pinned,
  port: number,
  version: "TLSv1" | "TLSv1.1" | "TLSv1.2" | "TLSv1.3",
  protocol: ProtocolConfig
): Promise<VersionResult> {
  try {
    const socket = await connect(
      pin,
      {
        port,
        minVersion: version,
        maxVersion: version,
        // Allow legacy ciphers so old protocol probes reflect server config
        // rather than this client's defaults.
        ciphers: "DEFAULT:@SECLEVEL=0",
      },
      protocol
    );
    const proto = socket.getProtocol();
    socket.end();
    return { status: "accepted", detail: proto ?? undefined };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/timeout|timed out|ECONNREFUSED|ENOTFOUND|EAI_AGAIN/i.test(msg)) {
      return { status: "unreachable", detail: msg };
    }
    if (/alert|handshake|wrong version|no protocols|sslv3|tlsv1 alert/i.test(msg)) {
      return { status: "rejected" };
    }
    return { status: "unclear", detail: msg };
  }
}

async function probeHandshake(
  pin: Pinned,
  port: number,
  protocol: ProtocolConfig,
  groups?: string
): Promise<HandshakeResult> {
  try {
    const socket = await connect(
      pin,
      {
        port,
        minVersion: "TLSv1.3",
        maxVersion: "TLSv1.3",
        ...(groups ? { ecdhCurve: groups } : {}),
      },
      protocol
    );
    const cipher = socket.getCipher();
    const eph = socket.getEphemeralKeyInfo?.() as { name?: string } | undefined;
    const result: HandshakeResult = {
      ok: true,
      protocol: socket.getProtocol() ?? undefined,
      cipher: cipher?.name,
      // Node does not expose the TLS 1.3 negotiated group directly; when a
      // group list was forced, success tells us the negotiated group.
      group: groups ?? eph?.name,
    };
    socket.end();
    return result;
  } catch {
    return { ok: false, group: groups };
  }
}

// Certificate signature OID byte patterns found inside the DER.
const SIG_OIDS: Array<[string, number[]]> = [
  ["ecdsa-with-SHA256", [0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x04, 0x03, 0x02]],
  ["ecdsa-with-SHA384", [0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x04, 0x03, 0x03]],
  ["sha256WithRSAEncryption", [0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x0b]],
  ["sha384WithRSAEncryption", [0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x0c]],
  ["sha1WithRSAEncryption", [0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x05]],
];

async function certInfo(
  pin: Pinned,
  port: number,
  protocol: ProtocolConfig
): Promise<{ sig: string; issuer: string; validTo: string }> {
  try {
    const socket = await connect(pin, { port }, protocol);
    const cert = socket.getPeerCertificate(true);
    socket.end();
    if (!cert?.raw) return { sig: "", issuer: "", validTo: "" };
    let sig = "";
    for (const [name, oid] of SIG_OIDS) {
      if ((cert.raw as Buffer).includes(Buffer.from(oid))) {
        sig = name;
        break;
      }
    }
    const issuer =
      cert.issuer && typeof cert.issuer === "object"
        ? ((cert.issuer as Record<string, string>).O ??
           (cert.issuer as Record<string, string>).CN ??
           "")
        : "";
    return { sig, issuer, validTo: cert.valid_to ?? "" };
  } catch {
    return { sig: "", issuer: "", validTo: "" };
  }
}

function headPinned(pin: Pinned, port: number): Promise<Headers> {
  return new Promise((resolve, reject) => {
    if (ipaddr.isPrivate(pin.addr)) {
      reject(new Error("refused: private address"));
      return;
    }
    const req = https.request(
      {
        host: pin.addr,
        servername: pin.host,
        port,
        method: "HEAD",
        path: EDGE_PATH,
        headers: { host: port === 443 ? pin.host : `${pin.host}:${port}` },
        rejectUnauthorized: false,
        timeout: EDGE_TIMEOUT_MS,
      },
      (res) => {
        const h = new Headers();
        for (const [k, v] of Object.entries(res.headers)) {
          if (v !== undefined) h.set(k, Array.isArray(v) ? v.join(", ") : String(v));
        }
        res.resume();
        resolve(h);
      }
    );
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", reject);
    req.end();
  });
}

async function edgeHeaders(pin: Pinned, port: number): Promise<Headers> {
  if (!isWorkersRuntime()) return headPinned(pin, port);
  // Workers fetch() cannot reach private address ranges, and the Workers
  // runtime has no way to pin an address, so a plain fetch is safe here.
  const url = (port === 443 ? `https://${pin.host}` : `https://${pin.host}:${port}`) + EDGE_PATH;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EDGE_TIMEOUT_MS);
  try {
    const res = await fetch(url, { method: "HEAD", redirect: "manual", signal: controller.signal });
    return res.headers;
  } finally {
    clearTimeout(timer);
  }
}

async function detectEdge(pin: Pinned, port: number): Promise<string> {
  try {
    const headers = await edgeHeaders(pin, port);
    if (headers.get("cf-ray") || headers.get("server")?.toLowerCase() === "cloudflare") {
      return "Cloudflare";
    }
    if (headers.get("server")?.toLowerCase() === "netlify" || headers.get("x-nf-request-id")) {
      return "Netlify";
    }
    const server = headers.get("server");
    if (server) return server.replace("()", "").trim() || "unknown";
    return "unknown";
  } catch {
    return "unknown";
  }
}

export async function resolvePublic(
  host: string
): Promise<{ ok: boolean; reason?: string; addresses?: string[] }> {
  try {
    const records = await dns.lookup(host, { all: true });
    if (records.length === 0) return { ok: false, reason: "Host could not be resolved." };
    for (const { address } of records) {
      if (ipaddr.isPrivate(address)) {
        return { ok: false, reason: "Host resolves to a private or reserved address." };
      }
    }
    return { ok: true, addresses: records.map((r) => r.address) };
  } catch {
    return { ok: false, reason: "Host could not be resolved." };
  }
}

/** The target was refused before any connection (bad name or private address). */
export class TargetRefusedError extends Error {}

/** Normalize user input ("https://Example.com:8443/path") to host, port and protocol. */
export function parseTarget(rawTarget: string): {
  host: string;
  port: number;
  target: string;
  protocol: ProtocolConfig;
} {
  const trimmed = rawTarget.trim().toLowerCase();
  const schemeMatch = trimmed.match(/^([a-z][a-z0-9+.-]*):\/\//);
  const scheme = schemeMatch ? schemeMatch[1] : "https";
  const protocol = PROTOCOLS[scheme] ?? PROTOCOLS.https;

  const cleaned = trimmed.replace(/^[a-z][a-z0-9+.-]*:\/\//, "").split("/")[0];
  let host = cleaned;
  let port = defaultPortFor(protocol);

  if (cleaned.includes(":") && !cleaned.startsWith("[")) {
    const idx = cleaned.lastIndexOf(":");
    const p = cleaned.slice(idx + 1);
    if (/^\d+$/.test(p)) {
      host = cleaned.slice(0, idx);
      port = parseInt(p, 10);
    }
  }
  return { host, port, target: `${host}:${port}`, protocol };
}

function defaultPortFor(protocol: ProtocolConfig): number {
  switch (protocol.scheme) {
    case "https":
      return 443;
    case "smtps":
      return 465;
    case "imaps":
      return 993;
    case "pop3s":
      return 995;
    case "ldaps":
      return 636;
    case "postgres":
      return 5432;
    case "smtp":
      return 587;
    case "imap":
      return 143;
    case "pop3":
      return 110;
    default:
      return 443;
  }
}

export function isAllowedPort(protocol: ProtocolConfig, port: number): boolean {
  const allowed = ALLOWED_PORTS[protocol.scheme];
  if (!allowed) return false;
  return allowed.has(port);
}

export async function scan(rawTarget: string): Promise<ScanResult> {
  const { host, port, target, protocol } = parseTarget(rawTarget);

  if (!isAllowedPort(protocol, port)) {
    throw new TargetRefusedError(
      `Port ${port} is not in the allow list for ${protocol.scheme}.`
    );
  }

  const resolution = await resolvePublic(host);
  if (!resolution.ok || !resolution.addresses) {
    throw new TargetRefusedError(resolution.reason ?? "Host could not be resolved.");
  }
  const pin: Pinned = { host, addr: resolution.addresses[0] };

  if (isWorkersRuntime()) return radarScan(pin, port, target);

  const useEdge = protocol.scheme === "https";

  // All probes are independent: run them in one round, not two.
  const [v10, v11, v12, v13, handshake, classicalOnly, hybridOnly, cert, edge] = await Promise.all([
    probeVersion(pin, port, "TLSv1", protocol),
    probeVersion(pin, port, "TLSv1.1", protocol),
    probeVersion(pin, port, "TLSv1.2", protocol),
    probeVersion(pin, port, "TLSv1.3", protocol),

    probeHandshake(pin, port, protocol),
    probeHandshake(pin, port, protocol, "X25519"),
    probeHandshake(pin, port, protocol, "X25519MLKEM768"),
    certInfo(pin, port, protocol),
    useEdge ? detectEdge(pin, port) : Promise.resolve("unknown"),
  ]);

  // If no probe produced a real answer, the runtime cannot do raw TLS. Fail
  // instead of grading every host as "not ready".
  const versions = [v10, v11, v12, v13];
  if (versions.every((v) => v.status === "unclear") && !handshake.ok && !hybridOnly.ok && !classicalOnly.ok) {
    throw new ScannerUnavailableError(
      `TLS probing is not supported on this runtime (${v13.detail ?? "unknown error"}).`
    );
  }

  // Node does not expose the negotiated TLS 1.3 group on a default handshake.
  // Infer it from the forced-group probes: a TLS 1.3 server picks the
  // strongest mutually supported group, so if a hybrid-only client succeeds,
  // the default handshake negotiated the hybrid group too.
  if (handshake.ok && !handshake.group) {
    if (hybridOnly.ok) handshake.group = "X25519MLKEM768";
    else if (classicalOnly.ok) handshake.group = "X25519";
  }

  return {
    target,
    versions: {
      "TLS 1.0": v10,
      "TLS 1.1": v11,
      "TLS 1.2": v12,
      "TLS 1.3": v13,
    },
    handshake,
    classicalOnly,
    hybridOnly,
    certSig: cert.sig,
    issuer: cert.issuer,
    validTo: cert.validTo,
    edge,
    source: "tls-probe",
  };
}
