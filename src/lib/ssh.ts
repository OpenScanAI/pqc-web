import net from "node:net";
import type { Pinned } from "./scan";
import ipaddr from "./ip";

export interface SshResult {
  target: string;
  banner: string;
  kexAlgorithms: string[];
  hostKeyAlgorithms: string[];
  pqKex: string[];
  error?: string;
}

const PQ_KEX_METHODS = [
  "mlkem768x25519-sha256",
  "sntrup761x25519-sha512",
  "sntrup761x25519-sha512@openssh.com",
  "mlkem768nistp256-sha256",
  "mlkem1024nistp384-sha384",
];

const SSH_TIMEOUT_MS = 8000;

function isPqKex(method: string): boolean {
  return PQ_KEX_METHODS.some((pq) => method.toLowerCase().includes(pq));
}

function readLine(socket: net.Socket): Promise<string> {
  return new Promise((resolve, reject) => {
    const onData = (data: Buffer) => {
      const idx = data.indexOf("\n");
      if (idx >= 0) {
        socket.off("data", onData);
        socket.off("error", reject);
        socket.off("timeout", onTimeout);
        const line = data.slice(0, idx).toString("utf8").replace(/\r$/, "");
        resolve(line);
      }
    };
    const onTimeout = () => reject(new Error("timeout"));
    socket.on("data", onData);
    socket.once("error", reject);
    socket.once("timeout", onTimeout);
  });
}

function readExact(socket: net.Socket, n: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let received = 0;
    const onData = (data: Buffer) => {
      chunks.push(data);
      received += data.length;
      if (received >= n) {
        socket.off("data", onData);
        socket.off("error", reject);
        socket.off("timeout", onTimeout);
        resolve(Buffer.concat(chunks).subarray(0, n));
      }
    };
    const onTimeout = () => reject(new Error("timeout"));
    socket.on("data", onData);
    socket.once("error", reject);
    socket.once("timeout", onTimeout);
  });
}

function readNameList(buf: Buffer, offset: number): { list: string[]; next: number } {
  const len = buf.readUInt32BE(offset);
  offset += 4;
  const raw = buf.subarray(offset, offset + len).toString("utf8");
  offset += len;
  return { list: raw.split(",").filter(Boolean), next: offset };
}

export function parseKexinit(buf: Buffer): { kexAlgorithms: string[]; hostKeyAlgorithms: string[] } | null {
  if (buf.length < 5) return null;
  const packetLen = buf.readUInt32BE(0);
  const paddingLen = buf[4];
  const payloadLen = packetLen - paddingLen - 1;
  const payload = buf.subarray(5, 5 + payloadLen);
  if (payload[0] !== 20) return null; // SSH_MSG_KEXINIT

  let offset = 1 + 16; // msg type + cookie
  const kex = readNameList(payload, offset);
  offset = kex.next;
  const hostKey = readNameList(payload, offset);

  return { kexAlgorithms: kex.list, hostKeyAlgorithms: hostKey.list };
}

export async function scanSsh(pin: Pinned, port: number): Promise<SshResult> {
  if (ipaddr.isPrivate(pin.addr)) {
    return { target: `${pin.host}:${port}`, banner: "", kexAlgorithms: [], hostKeyAlgorithms: [], pqKex: [], error: "refused: private address" };
  }

  const socket = new net.Socket();
  socket.setTimeout(SSH_TIMEOUT_MS);

  try {
    await new Promise<void>((resolve, reject) => {
      socket.connect(port, pin.addr, resolve);
      socket.once("error", reject);
      socket.once("timeout", () => reject(new Error("timeout")));
    });

    const banner = await readLine(socket);
    if (!banner.startsWith("SSH-2.0")) {
      socket.destroy();
      return { target: `${pin.host}:${port}`, banner, kexAlgorithms: [], hostKeyAlgorithms: [], pqKex: [], error: "Not an SSH-2.0 server" };
    }

    socket.write("SSH-2.0-PQCScanX_0.1.0\r\n");

    const header = await readExact(socket, 5);
    const packetLen = header.readUInt32BE(0);
    if (packetLen > 65536) {
      socket.destroy();
      return { target: `${pin.host}:${port}`, banner, kexAlgorithms: [], hostKeyAlgorithms: [], pqKex: [], error: "KEXINIT packet too large" };
    }
    const rest = await readExact(socket, packetLen);
    const packet = Buffer.concat([header, rest]);
    const parsed = parseKexinit(packet);

    socket.destroy();

    if (!parsed) {
      return { target: `${pin.host}:${port}`, banner, kexAlgorithms: [], hostKeyAlgorithms: [], pqKex: [], error: "Failed to parse KEXINIT" };
    }

    const pqKex = parsed.kexAlgorithms.filter(isPqKex);
    return {
      target: `${pin.host}:${port}`,
      banner,
      kexAlgorithms: parsed.kexAlgorithms,
      hostKeyAlgorithms: parsed.hostKeyAlgorithms,
      pqKex,
    };
  } catch (err) {
    socket.destroy();
    return {
      target: `${pin.host}:${port}`,
      banner: "",
      kexAlgorithms: [],
      hostKeyAlgorithms: [],
      pqKex: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
