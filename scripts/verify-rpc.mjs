#!/usr/bin/env node
// Ground-truth harness for the RPC scanner (cross-check methods A + B).
// Given an RPC URL, independently measure what the scanner claims:
//   [TLS]  openssl s_client: protocol versions, cipher, classical group
//          (hybrid ML-KEM is NOT covered: openssl < 3.5 lacks the groups)
//   [RPC]  direct JSON-RPC calls: family, chain id, client version, block
//   [NAME] ethereum-lists/chains registry: chain id -> network name
//   [HDR]  response headers: HSTS, CORS, server, rate limits
// Usage: node scripts/verify-rpc.mjs https://erpc.xinfin.network
import { execFileSync } from "node:child_process";

const url = process.argv[2];
if (!url) {
  console.error("usage: node scripts/verify-rpc.mjs <rpc-url>");
  process.exit(1);
}

const parsed = new URL(url);
const host = parsed.hostname;
const port = parsed.port || (parsed.protocol === "https:" ? "443" : "80");

function sClient(args) {
  try {
    const out = execFileSync(
      "openssl",
      ["s_client", "-connect", `${host}:${port}`, "-servername", host, ...args],
      { input: "", encoding: "utf8", timeout: 15000, stdio: ["pipe", "pipe", "pipe"] }
    );
    return out;
  } catch (e) {
    return String(e.stdout ?? "") + String(e.stderr ?? "");
  }
}

async function rpc(methods) {
  const single = methods.length === 1;
  const body = single
    ? { jsonrpc: "2.0", id: 1, method: methods[0], params: [] }
    : methods.map((m, i) => ({ jsonrpc: "2.0", id: i + 1, method: m, params: [] }));
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      // Cloudflare-fronted endpoints 403 undici's default user-agent.
      "user-agent": "pqcscanx-verify/1.0 (+https://pq.openscan.ai)",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, headers: res.headers, json };
}

const report = { url, tls: {}, rpc: {}, registry: {}, headers: {} };

// [TLS] versions + cipher (classical only; openssl < 3.5 has no ML-KEM
// groups). SECLEVEL=0 matters: openssl 3.x otherwise rejects TLS 1.0/1.1
// client-side and a server that accepts them looks like it refuses.
for (const [label, flag] of [
  ["tls1_0", "-tls1"],
  ["tls1_1", "-tls1_1"],
  ["tls1_2", "-tls1_2"],
  ["tls1_3", "-tls1_3"],
]) {
  const out = sClient([flag, "-cipher", "DEFAULT:@SECLEVEL=0"]);
  const m = out.match(/New, (TLSv[\d.]+), Cipher is (\S+)/);
  report.tls[label] = m && m[2] !== "(NONE)" ? `accepted (${m[1]}, ${m[2]})` : "rejected/unreachable";
}
const def = sClient(["-tls1_3"]);
const grp = def.match(/Server Temp Key: (\S+)/);
report.tls.serverTempKey = grp ? grp[1] : "unknown";
report.tls.hybridMLKEM = "not checkable with this openssl (use Method C)";

// [RPC] EVM batch, then Solana, then Substrate
const evm = await rpc(["web3_clientVersion", "eth_chainId", "eth_blockNumber"]);
if (Array.isArray(evm.json) && evm.json.some((r) => r?.result)) {
  const byId = Object.fromEntries(evm.json.map((r) => [r.id, r.result]));
  report.rpc.family = "evm";
  report.rpc.clientVersion = byId[1] ?? null;
  report.rpc.chainIdHex = byId[2] ?? null;
  report.rpc.chainId = byId[2] ? parseInt(byId[2], 16) : null;
  report.rpc.blockNumber = byId[3] ? parseInt(byId[3], 16) : null;
} else {
  const sol = await rpc(["getVersion"]);
  const solRes = Array.isArray(sol.json) ? sol.json[0]?.result : sol.json?.result;
  if (solRes?.["solana-core"]) {
    report.rpc.family = "solana";
    report.rpc.clientVersion = solRes["solana-core"];
  } else {
    const sub = await rpc(["system_chain", "system_name", "system_version"]);
    if (Array.isArray(sub.json) && sub.json.some((r) => r?.result)) {
      const byId = Object.fromEntries(sub.json.map((r) => [r.id, r.result]));
      report.rpc.family = "substrate";
      report.rpc.chain = byId[1] ?? null;
      report.rpc.clientVersion = `${byId[2] ?? ""} ${byId[3] ?? ""}`.trim();
    } else {
      report.rpc.family = "unknown";
      report.rpc.note = `no JSON-RPC family answered (last HTTP ${sub.status})`;
    }
  }
}

// [NAME] registry lookup for EVM chain ids
if (report.rpc.family === "evm" && report.rpc.chainId) {
  try {
    const r = await fetch(
      `https://raw.githubusercontent.com/ethereum-lists/chains/master/_data/chains/eip155-${report.rpc.chainId}.json`,
      { signal: AbortSignal.timeout(10000) }
    );
    if (r.ok) {
      const d = await r.json();
      report.registry.name = d.name;
      report.registry.chain = d.chain;
    } else {
      report.registry.name = `chain ${report.rpc.chainId} not in registry (HTTP ${r.status})`;
    }
  } catch (e) {
    report.registry.error = String(e);
  }
}

// [CHAIN] independent chain-layer check for EVM endpoints: sample recent
// blocks, classify transaction signatures by raw r/s sizes and v encoding.
if (report.rpc.family === "evm" && report.rpc.blockNumber) {
  try {
    const latest = report.rpc.blockNumber; // already decimal from the [RPC] step
    const window = 24;
    const countPayload = Array.from({ length: window }, (_, i) => ({
      jsonrpc: "2.0",
      id: i + 1,
      method: "eth_getBlockTransactionCountByNumber",
      params: [`0x${(latest - i).toString(16)}`],
    }));
    const countsRaw = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": "pqcscanx-verify/1.0 (+https://pq.openscan.ai)" },
      body: JSON.stringify(countPayload),
      signal: AbortSignal.timeout(10000),
    }).then((r) => r.json()).catch(() => []);
    const withTx = (Array.isArray(countsRaw) ? countsRaw : [])
      .map((c) => ({ block: latest - ((c.id ?? 1) - 1), n: parseInt(c.result ?? "0x0", 16) }))
      .filter((x) => x.n > 0)
      .sort((a, b) => b.block - a.block);
    if (withTx.length === 0) {
      report.chainLayer = { verdict: "not-observable", note: `no transactions in last ${window} blocks` };
    } else {
      const b = await (async () => {
        const r = await fetch(url, {
          method: "POST",
          headers: { "content-type": "application/json", "user-agent": "pqcscanx-verify/1.0 (+https://pq.openscan.ai)" },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getBlockByNumber", params: [`0x${withTx[0].block.toString(16)}`, true] }),
          signal: AbortSignal.timeout(10000),
        }).then((x) => x.json());
        return r.result;
      })();
      const txs = (b?.transactions ?? []).slice(0, 10);
      const classified = txs.map((tx) => {
        const rLen = (tx.r?.length ?? 2) / 2 - 1;
        const sLen = (tx.s?.length ?? 2) / 2 - 1;
        const v = parseInt(tx.v ?? "0x0", 16);
        const eip155 = v - ((report.rpc.chainId ?? 0) * 2 + 35);
        const classical = rLen <= 33 && sLen <= 33 && (eip155 === 0 || eip155 === 1 || v === 27 || v === 28 || tx.type !== "0x0");
        return { hash: tx.hash?.slice(0, 18), rBytes: rLen, sBytes: sLen, v: `0x${v.toString(16)}`, classical };
      });
      report.chainLayer = {
        verdict: classified.every((c) => c.classical) ? "classical" : "unusual",
        sampledTxs: classified.length,
        sampledFromBlock: withTx[0].block,
        transactions: classified,
      };
    }
  } catch (e) {
    report.chainLayer = { error: String(e) };
  }
}

// [HDR] headers from the JSON-RPC POST itself
const hdr = await rpc(["web3_clientVersion"]);
for (const h of [
  "strict-transport-security",
  "access-control-allow-origin",
  "content-security-policy",
  "server",
  "cf-ray",
  "x-content-type-options",
  "www-authenticate",
]) {
  const v = hdr.headers.get(h);
  if (v) report.headers[h] = v;
}

console.log(JSON.stringify(report, null, 2));
