import { describe, it, expect, vi } from "vitest";
vi.mock("../../src/lib/charts.js", () => ({ make: () => ({ setOption() {} }), lineOpt: () => ({}), barOpt: () => ({}), disposeAll() {} }));
vi.mock("three", () => ({}));
vi.mock("three/examples/jsm/controls/OrbitControls.js", () => ({ OrbitControls: class {} }));
vi.mock("three/examples/jsm/renderers/CSS2DRenderer.js", () => ({ CSS2DRenderer: class {}, CSS2DObject: class {} }));
import { VIEWS, NAV } from "../../src/views/index.js";

describe("view registry", () => {
  it("has at least 16 views, every nav item registered, each with mount()", () => {
    expect(Object.keys(VIEWS).length).toBeGreaterThanOrEqual(16);
    NAV.flatMap((g) => g.items).forEach((id) => { expect(VIEWS[id]).toBeTruthy(); expect(typeof VIEWS[id].mount).toBe("function"); });
  });
});
