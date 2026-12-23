import { describe, it, expect } from "vitest";
import { fmt, esc, statusClass, k2c, lab } from "../../src/lib/format.js";

describe("format", () => {
  it("formats numbers with fixed decimals", () => { expect(fmt(1234.567, 1)).toBe("1,234.6"); expect(fmt(0, 2)).toBe("0.00"); });
  it("handles missing and non-finite values", () => { expect(fmt(null)).toBe("—"); expect(fmt(NaN)).toBe("—"); expect(fmt(Infinity)).toBe("—"); });
  it("uses exponent for tiny values", () => { expect(fmt(1e-6, 2)).toMatch(/e-6/); });
  it("escapes HTML", () => { expect(esc('<b a="1">&')).toBe("&lt;b a=&quot;1&quot;&gt;&amp;"); });
  it("classifies limits", () => {
    expect(statusClass(5, 0, 10)).toBe("ok"); expect(statusClass(11, 0, 10)).toBe("alarm"); expect(statusClass(9.5, 0, 10, 1)).toBe("warn");
  });
  it("converts K to °C and labels species", () => { expect(k2c(273.15)).toBe(0); expect(lab("Fe3O4")).toBe("Fe₃O₄"); expect(lab("XYZ")).toBe("XYZ"); });
});
