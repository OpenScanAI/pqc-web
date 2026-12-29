import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import de from "../messages/de.json";
import ar from "../messages/ar.json";

const keys = (o: object, p = ""): string[] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v as object, `${p}${k}.`) : [`${p}${k}`]));

describe("message catalogs", () => {
  for (const [name, cat] of Object.entries({ de, ar })) {
    it(`${name} has exactly the keys of en, none empty`, () => {
      expect(keys(cat).sort()).toEqual(keys(en).sort());
      expect(JSON.stringify(cat)).not.toContain('""');
    });
  }
});
