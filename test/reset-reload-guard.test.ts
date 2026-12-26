import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resetReloadGuard } from "../src/deploy.ts";
import { resetReloadGuard as resetFromIndex } from "../src/index.ts";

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
    assert.equal(map.has("module-script-html:once"), false);
  });

  it("clears only the custom key guard", () => {
    const map = stubStorage({ "app:once": "1", "module-script-html:once": "1" });
    resetFromIndex("app");
    assert.equal(map.has("app:once"), false);
    assert.equal(map.has("module-script-html:once"), true);
  });

  it("does not throw when storage throws", () => {
    Object.defineProperty(globalThis, "window", { value: globalThis, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", {
      value: { removeItem: () => { throw new Error("denied"); } },
      configurable: true,
    });
    assert.doesNotThrow(() => resetReloadGuard());
  });
});
