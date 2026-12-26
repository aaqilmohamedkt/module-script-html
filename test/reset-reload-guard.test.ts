import { describe, expect, it } from "vitest";
import { resetReloadGuard } from "../src/deploy";
import { resetReloadGuard as resetFromIndex } from "../src/index";

function stubStorage(seed: Record<string, string> = {}) {
  const map = new Map(Object.entries(seed));
  const storage = {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
    clear: () => map.clear(),
  };
  Object.defineProperty(globalThis, "window", { value: globalThis, configurable: true });
  Object.defineProperty(globalThis, "sessionStorage", { value: storage, configurable: true });
  return map;
}

describe("resetReloadGuard", () => {
  it("clears the default once guard", () => {
    const map = stubStorage({ "module-script-html:once": "1" });
    resetReloadGuard();
    expect(map.has("module-script-html:once")).toBe(false);
  });

  it("clears only the custom key guard", () => {
    const map = stubStorage({ "app:once": "1", "module-script-html:once": "1" });
    resetFromIndex("app");
    expect(map.has("app:once")).toBe(false);
    expect(map.has("module-script-html:once")).toBe(true);
  });

  it("does not throw when storage throws", () => {
    Object.defineProperty(globalThis, "window", { value: globalThis, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", {
      value: { removeItem: () => { throw new Error("denied"); } },
      configurable: true,
    });
    expect(() => resetReloadGuard()).not.toThrow();
  });
});
