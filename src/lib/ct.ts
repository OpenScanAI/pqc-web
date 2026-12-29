// Subdomain discovery from Certificate Transparency (crt.sh JSON).
// Only names are listed; every host is resolved and SSRF-checked by scan()
// when the user submits it to the batch scanner.

export const CT_MAX_NAMES = 100;

const LABEL_RE = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;

/** True for a plain DNS name: no wildcard, no empty labels, valid characters. */
function validName(name: string): boolean {
  return name.length <= 253 && name.split(".").every((l) => LABEL_RE.test(l));
}

/** Pull unique, non-wildcard names under `apex` out of crt.sh rows. Includes the apex itself. */
export function parseCtNames(
  rows: unknown,
  apex: string
): { names: string[]; truncated: boolean } {
  const found = new Set<string>();
  if (Array.isArray(rows)) {
    for (const row of rows) {
      const value = (row as { name_value?: unknown })?.name_value;
      if (typeof value !== "string") continue;
      for (const raw of value.split("\n")) {
        const name = raw.trim().toLowerCase();
        if (name.startsWith("*.")) continue; // wildcards are not hosts
        if (name !== apex && !name.endsWith(`.${apex}`)) continue;
        if (validName(name)) found.add(name);
      }
    }
  }
  const all = [...found].sort();
  return { names: all.slice(0, CT_MAX_NAMES), truncated: all.length > CT_MAX_NAMES };
}

export async function discoverSubdomains(
  apex: string
): Promise<{ names: string[]; truncated: boolean }> {
  const res = await fetch(
    `https://crt.sh/?q=${encodeURIComponent(`%.${apex}`)}&output=json`,
    { signal: AbortSignal.timeout(20_000), headers: { accept: "application/json" } }
  );
  if (!res.ok) throw new Error(`Certificate Transparency source returned ${res.status}.`);
  return parseCtNames(await res.json(), apex);
}
