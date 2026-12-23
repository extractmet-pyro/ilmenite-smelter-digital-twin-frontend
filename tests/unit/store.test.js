import { describe, it, expect } from "vitest";
import { store } from "../../src/lib/store.js";

describe("store", () => {
  it("appends records in sequence and ignores duplicates", () => {
    store.history = []; store.lastSeq = 0;
    let n = 0; const off = store.on("records", () => n++);
    expect(store.pushRecords([{ seq: 1, t_h: 0.1 }, { seq: 2, t_h: 0.2 }])).toBe(2);
    expect(store.pushRecords([{ seq: 2, t_h: 0.2 }])).toBe(0);
    expect(store.latest().seq).toBe(2); expect(n).toBe(1); off();
  });
  it("builds series", () => { store.history = [{ seq: 1, t_h: 1, a: 5 }]; expect(store.series("a")).toEqual([[1, 5]]); });
});
