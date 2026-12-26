import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { resetReloadGuard } from "../src/deploy.ts";

type Globals = typeof globalThis & {
  window?: unknown;
  sessionStorage?: unknown;
};

function stubStorage(seed: Record<string, string> = {}) {
  const map = new Map(Object.entries(seed));
  const storage = {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
    clear: () => map.clear(),
  };
  Object.defineProperty(globalThis, "window", {
    value: globalThis,
    configurable: true,
  });
  Object.defineProperty(globalThis, "sessionStorage", {
    value: storage,
    configurable: true,
  });
  return map;
}

afterEach(() => {
  const globals = globalThis as Globals;
  delete globals.window;
  delete globals.sessionStorage;
});

describe("resetReloadGuard", () => {
  it("clears the default once guard", () => {
    const map = stubStorage({ "module-script-html:once": "1" });
    resetReloadGuard();
    assert.equal(map.has("module-script-html:once"), false);
  });

  it("clears only the custom key guard", () => {
    const map = stubStorage({
      "app:once": "1",
      "module-script-html:once": "1",
    });
    resetReloadGuard("app");
    assert.equal(map.has("app:once"), false);
    assert.equal(map.has("module-script-html:once"), true);
  });

  it("normalizes the custom key", () => {
    const map = stubStorage({ "app:once": "1" });
    resetReloadGuard("  app  ");
    assert.equal(map.has("app:once"), false);
  });

  it("is a no-op without window", () => {
    assert.doesNotThrow(() => resetReloadGuard());
  });

  it("does not throw when storage throws", () => {
    Object.defineProperty(globalThis, "window", {
      value: globalThis,
      configurable: true,
    });
    Object.defineProperty(globalThis, "sessionStorage", {
      value: {
        removeItem: () => {
          throw new Error("denied");
        },
      },
      configurable: true,
    });
    assert.doesNotThrow(() => resetReloadGuard());
  });
});
