import { describe, expect, it } from "vitest";
import { parseCtNames, CT_MAX_NAMES } from "@/lib/ct";

describe("parseCtNames", () => {
  it("dedupes, drops wildcards and foreign names, splits multi-name rows", () => {
    const rows = [
      { name_value: "www.example.com\n*.example.com" },
      { name_value: "API.example.com\nwww.example.com" },
      { name_value: "evil-example.com\nexample.com.evil.org\nbad_name.example.com" },
    ];
    const { names, truncated } = parseCtNames(rows, "example.com");
    expect(names).toEqual(["api.example.com", "www.example.com"]);
    expect(truncated).toBe(false);
  });

  it("caps at 100 and reports truncation", () => {
    const rows = Array.from({ length: 150 }, (_, i) => ({ name_value: `h${i}.example.com` }));
    const { names, truncated } = parseCtNames(rows, "example.com");
    expect(names).toHaveLength(CT_MAX_NAMES);
    expect(truncated).toBe(true);
  });

  it("tolerates garbage", () => {
    expect(parseCtNames(null, "example.com").names).toEqual([]);
    expect(parseCtNames([{ name_value: 5 }], "example.com").names).toEqual([]);
  });
});
