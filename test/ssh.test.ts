import { describe, it, expect } from "vitest";
import { parseKexinit } from "@/lib/ssh";

function buildNameList(names: string[]): Buffer {
  const raw = names.join(",");
  const buf = Buffer.alloc(4 + raw.length);
  buf.writeUInt32BE(raw.length, 0);
  buf.write(raw, 4);
  return buf;
}

function buildKexinitPacket(kex: string[], hostKey: string[]): Buffer {
  const msgType = Buffer.from([20]);
  const cookie = Buffer.alloc(16);
  const payload = Buffer.concat([
    msgType,
    cookie,
    buildNameList(kex),
    buildNameList(hostKey),
    buildNameList(["aes256-gcm@openssh.com"]),
    buildNameList(["aes256-gcm@openssh.com"]),
    buildNameList(["hmac-sha2-256"]),
    buildNameList(["hmac-sha2-256"]),
    buildNameList(["none"]),
    buildNameList(["none"]),
    buildNameList([]),
    buildNameList([]),
    Buffer.from([0]), // first_kex_packet_follows = false
    Buffer.alloc(4), // reserved
  ]);

  const blockSize = 8;
  let paddingLen = blockSize - ((payload.length + 5) % blockSize);
  if (paddingLen < 4) paddingLen += blockSize;
  const padding = Buffer.alloc(paddingLen);
  const packetLen = 1 + payload.length + paddingLen;
  const header = Buffer.alloc(4);
  header.writeUInt32BE(packetLen, 0);

  return Buffer.concat([header, Buffer.from([paddingLen]), payload, padding]);
}

describe("parseKexinit", () => {
  it("parses PQ kex algorithms from a KEXINIT packet", () => {
    const packet = buildKexinitPacket(
      ["mlkem768x25519-sha256", "curve25519-sha256", "ecdh-sha2-nistp256"],
      ["ssh-ed25519"]
    );
    const parsed = parseKexinit(packet);
    expect(parsed).not.toBeNull();
    expect(parsed!.kexAlgorithms).toContain("mlkem768x25519-sha256");
    expect(parsed!.hostKeyAlgorithms).toContain("ssh-ed25519");
  });

  it("returns null for a non-KEXINIT message", () => {
    const packet = buildKexinitPacket(["curve25519-sha256"], ["ssh-ed255"]);
    packet[5] = 21; // change msg type
    const parsed = parseKexinit(packet);
    expect(parsed).toBeNull();
  });
});
