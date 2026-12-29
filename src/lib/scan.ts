// Port of tls_pq_check.py to Node.js built-in tls module.
// Requires Node with OpenSSL 3.5+ for hybrid group probing (X25519MLKEM768).
import tls from "node:tls";
import https from "node:https";
import dns from "node:dns/promises";
import ipaddr from "./ip";
import { probeInterop, type Interop } from "./clienthello";
import { TLS12_SUITES, TLS13_SUITES, type CipherSupport } from "./ciphers";
import { analyzeCert, type CertAnalysis } from "./cert";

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

/** Key exchange groups probed one at a time (hybrid and pure ML-KEM, then classical). */
export const PQ_GROUPS = ["X25519MLKEM768", "SecP256r1MLKEM768", "SecP384r1MLKEM1024", "MLKEM768", "MLKEM1024"];
export const CLASSICAL_GROUPS = ["X25519", "secp256r1", "secp384r1"];

export interface AddressResult {
  ip: string;
  tls13: boolean;
  pq: boolean;
  group?: string;
  /** false: no connection could be made, so tls13/pq were not measured. */
  reachable?: boolean;
}

const MAX_ADDRESSES = 8;

export interface ScanResult {
  target: string;
  versions: Record<string, VersionResult>;
  handshake: HandshakeResult;
  classicalOnly: HandshakeResult;
  hybridOnly: HandshakeResult;
  certSig: string;
  /** Parsed leaf certificate (key, chain trust, expiry); absent when not measured. */
  cert?: CertAnalysis | null;
  /** Per-group acceptance from forced-group probes; absent when not measured (Workers). */
  groups?: Record<string, boolean>;
  /** TLS 1.3 and PQ result per resolved address (first address is the full probe). */
  perAddress?: AddressResult[];
  /** Cipher suites accepted per version (one suite offered at a time). */
  ciphers?: CipherSupport;
  /** HelloRetryRequest and key-share interoperability results; absent when not measured. */
  interop?: Interop;
  /** True when more than MAX_ADDRESSES resolved and the rest were skipped. */
  addressesCapped?: boolean;
  issuer: string;
  validTo: string;
  edge: string;
  /** Raw HTTP Server header, a fact only; says nothing about TLS termination. */
  server?: string;
  /** Parsed Strict-Transport-Security header; undefined when absent or not measured. */
  hsts?: HstsInfo;
  /** Alt-Svc advertises HTTP/3. PQ over QUIC is not measured. */
  http3?: boolean;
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

/** Radar names its implementation-bug flags; map the three key-share ones. */
function radarInterop(bugs?: Record<string, boolean>): Interop | undefined {
  if (!bugs || !("hrrFailure" in bugs || "splitClientHello" in bugs || "unknownKeyshare" in bugs)) return undefined;
  return {
    hrrFailure: bugs.hrrFailure,
    splitClientHelloFailure: bugs.splitClientHello,
    unknownKeyshareFailure: bugs.unknownKeyshare,
  };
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
  const { edge, server, hsts, http3 } = await edgePromise;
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
    interop: radarInterop(r.bugs),
    edge,
    server,
    hsts,
    http3,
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

function connect(pin: Pinned, opts: tls.ConnectionOptions): Promise<tls.TLSSocket> {
  return new Promise((resolve, reject) => {
    // Dial the checked address, never the name: a second DNS lookup could
    // return a private address (DNS rebinding). The name goes in SNI only.
    if (ipaddr.isPrivate(pin.addr)) {
      reject(new Error("refused: private address"));
      return;
    }
    const socket = tls.connect({ rejectUnauthorized: false, ...opts, host: pin.addr, servername: pin.host }, () => {
      resolve(socket);
    });
    socket.setTimeout(TIMEOUT_MS);
    socket.once("timeout", () => {
      socket.destroy();
      reject(new Error("timeout"));
    });
    socket.once("error", (err) => reject(err));
  });
}

async function probeVersion(
  pin: Pinned,
  port: number,
  version: "TLSv1" | "TLSv1.1" | "TLSv1.2" | "TLSv1.3"
): Promise<VersionResult> {
  try {
    const socket = await connect(pin, {
      port,
      minVersion: version,
      maxVersion: version,
      // Allow legacy ciphers so old protocol probes reflect server config
      // rather than this client's defaults.
      ciphers: "DEFAULT:@SECLEVEL=0",
    });
    const proto = socket.getProtocol();
    socket.end();
    return { status: "accepted", detail: proto ?? undefined };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/timeout|timed out|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ENETUNREACH|EHOSTUNREACH/i.test(msg)) {
      return { status: "unreachable", detail: msg };
    }
    if (/alert|handshake|wrong version|no protocols|sslv3|tlsv1 alert/i.test(msg)) {
      return { status: "rejected" };
    }
    return { status: "unclear", detail: msg };
  }
}

/** Offer one suite at a time; a suite this OpenSSL lacks throws and counts as not accepted. */
async function probeCipher(pin: Pinned, port: number, version: "TLSv1.2" | "TLSv1.3", suite: string): Promise<boolean> {
  try {
    const socket = await connect(pin, {
      port,
      minVersion: version,
      maxVersion: version,
      ciphers: version === "TLSv1.2" ? `${suite}:@SECLEVEL=0` : suite,
    });
    socket.end();
    return true;
  } catch {
    return false;
  }
}

async function enumerateCiphers(pin: Pinned, port: number, tls12: boolean, tls13: boolean): Promise<CipherSupport> {
  const jobs: Array<{ v: "TLSv1.2" | "TLSv1.3"; suite: string }> = [
    ...(tls13 ? TLS13_SUITES.map((suite) => ({ v: "TLSv1.3" as const, suite })) : []),
    ...(tls12 ? TLS12_SUITES.map((suite) => ({ v: "TLSv1.2" as const, suite })) : []),
  ];
  const out: CipherSupport = { tls12: [], tls13: [] };
  for (let i = 0; i < jobs.length; i += 5) {
    const batch = jobs.slice(i, i + 5);
    const ok = await Promise.all(batch.map((j) => probeCipher(pin, port, j.v, j.suite)));
    batch.forEach((j, k) => ok[k] && out[j.v === "TLSv1.2" ? "tls12" : "tls13"].push(j.suite));
  }
  return out;
}

async function probeHandshake(
  pin: Pinned,
  port: number,
  groups?: string
): Promise<HandshakeResult> {
  try {
    const socket = await connect(pin, {
      port,
      minVersion: "TLSv1.3",
      maxVersion: "TLSv1.3",
      ...(groups ? { ecdhCurve: groups } : {}),
    });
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

async function certInfo(pin: Pinned, port: number): Promise<{ sig: string; issuer: string; validTo: string; cert: CertAnalysis | null }> {
  const cert = await analyzeCert(pin, port);
  return { sig: cert?.signatureAlgorithm ?? "", issuer: cert?.issuer ?? "", validTo: cert?.validTo ?? "", cert };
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

/**
 * Attribute to a CDN only on a real fingerprint. A plain `Server` header
 * (nginx, awselb) names a reverse proxy, not an edge, so it is reported as a
 * fact in `server` and makes no claim about where TLS terminates.
 */
export interface HstsInfo {
  maxAge: number;
  includeSubDomains: boolean;
  preload: boolean;
}

/** Parse a Strict-Transport-Security header; undefined when absent or without max-age. */
export function parseHsts(value: string | null | undefined): HstsInfo | undefined {
  if (!value) return undefined;
  const m = /(?:^|;)\s*max-age\s*=\s*"?(\d+)"?/i.exec(value);
  if (!m) return undefined;
  return {
    maxAge: Number(m[1]),
    includeSubDomains: /(?:^|;)\s*includeSubDomains\s*(?:;|$)/i.test(value),
    preload: /(?:^|;)\s*preload\s*(?:;|$)/i.test(value),
  };
}

/** True when Alt-Svc advertises HTTP/3 (h3 or a draft h3-NN). */
export function advertisesHttp3(altSvc: string | null | undefined): boolean {
  return !!altSvc && /(?:^|[\s,])h3(?:-\d+)?\s*=/i.test(altSvc);
}

export function edgeFromHeaders(h: Headers): { edge: string; server?: string; hsts?: HstsInfo; http3?: boolean } {
  const server = h.get("server")?.replace("()", "").trim() || undefined;
  const sv = server?.toLowerCase();
  let edge = "unknown";
  if (h.get("cf-ray") || sv === "cloudflare") edge = "Cloudflare";
  else if (sv === "netlify" || h.get("x-nf-request-id")) edge = "Netlify";
  else if (h.get("x-amz-cf-id") || sv === "cloudfront") edge = "CloudFront";
  else if (h.get("x-vercel-id") || sv === "vercel") edge = "Vercel";
  else if (h.get("x-fastly-request-id")) edge = "Fastly";
  else if (sv?.startsWith("akamaighost") || h.get("x-akamai-transformed")) edge = "Akamai";
  return { edge, server, hsts: parseHsts(h.get("strict-transport-security")), http3: advertisesHttp3(h.get("alt-svc")) || undefined };
}

async function detectEdge(pin: Pinned, port: number): Promise<ReturnType<typeof edgeFromHeaders>> {
  try {
    return edgeFromHeaders(await edgeHeaders(pin, port));
  } catch {
    return { edge: "unknown" };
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

/** Normalize user input ("https://Example.com:8443/path") to host and port. */
export function parseTarget(rawTarget: string): { host: string; port: number; target: string } {
  const cleaned = rawTarget
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0];
  let host = cleaned;
  let port = 443;
  if (cleaned.includes(":") && !cleaned.startsWith("[")) {
    const idx = cleaned.lastIndexOf(":");
    const p = cleaned.slice(idx + 1);
    if (/^\d+$/.test(p)) {
      host = cleaned.slice(0, idx);
      port = parseInt(p, 10);
    }
  }
  return { host, port, target: `${host}:${port}` };
}

async function remoteProbe(host: string, port: number): Promise<ScanResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const res = await fetch(`${process.env.SCANNER_URL!.replace(/\/$/, "")}/api/probe`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${process.env.SCANNER_TOKEN}` },
      body: JSON.stringify({ host, port }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`probe service returned ${res.status}`);
    const r = (await res.json()) as ScanResult;
    if (!r?.versions || !r.handshake) throw new Error("probe service returned an unexpected body");
    return r;
  } finally {
    clearTimeout(timer);
  }
}

/** The probe service result wins; Radar is only a cross-check on the key exchange. */
export function mergeProbe(probe: ScanResult, radar?: ScanResult): ScanResult {
  const limitations = [...(probe.limitations ?? [])];
  if (radar && radar.hybridOnly.ok !== (probe.hybridOnly.ok || isPq(probe.handshake.group))) {
    limitations.push(
      `Cloudflare Radar and the probe service disagree on hybrid key exchange (Radar: ${radar.handshake.group ?? "none"}; probe: ${probe.handshake.group ?? "none"}). Radar measures from its own vantage point.`
    );
  }
  return { ...probe, limitations };
}

export async function scan(rawTarget: string): Promise<ScanResult> {
  const { host, port, target } = parseTarget(rawTarget);

  const resolution = await resolvePublic(host);
  if (!resolution.ok || !resolution.addresses) {
    throw new TargetRefusedError(resolution.reason ?? "Host could not be resolved.");
  }
  const pin: Pinned = { host, addr: resolution.addresses[0] };

  if (isWorkersRuntime()) {
    // Full probe on an external Node service when configured; Radar otherwise
    // or when the service fails.
    if (process.env.SCANNER_URL && process.env.SCANNER_TOKEN) {
      try {
        const probe = await remoteProbe(host, port);
        const radar = await radarScan(pin, port, target).catch(() => undefined);
        return mergeProbe(probe, radar);
      } catch {
        // fall through to Radar
      }
    }
    return radarScan(pin, port, target);
  }

  // All probes are independent: run them in one round, not two.
  const [v10, v11, v12, v13, handshake, classicalOnly, hybridOnly, cert, edgeInfo] = await Promise.all([
    probeVersion(pin, port, "TLSv1"),
    probeVersion(pin, port, "TLSv1.1"),
    probeVersion(pin, port, "TLSv1.2"),
    probeVersion(pin, port, "TLSv1.3"),

    probeHandshake(pin, port),
    probeHandshake(pin, port, "X25519"),
    probeHandshake(pin, port, "X25519MLKEM768"),
    certInfo(pin, port),
    detectEdge(pin, port),
  ]);

  // Remaining groups, three at a time to stay gentle on the target.
  const groups: Record<string, boolean> = { X25519: classicalOnly.ok, X25519MLKEM768: hybridOnly.ok };
  const rest = [...PQ_GROUPS, ...CLASSICAL_GROUPS].filter((g) => !(g in groups));
  for (let i = 0; i < rest.length; i += 3) {
    const batch = rest.slice(i, i + 3);
    const res = await Promise.all(batch.map((g) => probeHandshake(pin, port, g)));
    batch.forEach((g, j) => (groups[g] = res[j].ok));
  }

  const interop = v13.status === "accepted" ? await probeInterop(pin, port).catch(() => undefined) : undefined;
  const ciphers = await enumerateCiphers(pin, port, v12.status === "accepted", v13.status === "accepted");

  // Same checks on every other resolved address (SNI stays the host name).
  const addrs = [...new Set(resolution.addresses)];
  const perAddress: AddressResult[] = [
    { ip: pin.addr, tls13: v13.status === "accepted", pq: hybridOnly.ok || isPq(handshake.group), group: handshake.group },
  ];
  const others = addrs.filter((a) => a !== pin.addr).slice(0, MAX_ADDRESSES - 1);
  for (let i = 0; i < others.length; i += 3) {
    perAddress.push(
      ...(await Promise.all(
        others.slice(i, i + 3).map(async (ip) => {
          const p: Pinned = { host, addr: ip };
          const [t13, hs, hy] = await Promise.all([
            probeVersion(p, port, "TLSv1.3"),
            probeHandshake(p, port),
            probeHandshake(p, port, "X25519MLKEM768"),
          ]);
          const group = hs.group ?? (hy.ok ? "X25519MLKEM768" : hs.ok ? "X25519" : undefined);
          const reachable = !(t13.status === "unreachable" && !hs.ok && !hy.ok);
          return { ip, tls13: t13.status === "accepted", pq: hy.ok || isPq(hs.group), group, reachable };
        })
      ))
    );
  }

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
    cert: cert.cert,
    groups,
    perAddress,
    ciphers,
    interop,
    addressesCapped: addrs.length > MAX_ADDRESSES,
    issuer: cert.issuer,
    validTo: cert.validTo,
    edge: edgeInfo.edge,
    server: edgeInfo.server,
    hsts: edgeInfo.hsts,
    http3: edgeInfo.http3,
    source: "tls-probe",
  };
}
