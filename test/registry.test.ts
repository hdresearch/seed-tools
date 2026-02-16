import { describe, it, expect } from "vitest";
import { buildIndex, findSeedFiles } from "../src/registry.js";
import { join } from "node:path";

const FIXTURES = join(import.meta.dirname, "fixtures");

describe("findSeedFiles", () => {
  it("finds all seed files in fixtures", () => {
    const files = findSeedFiles(FIXTURES);
    expect(files.length).toBeGreaterThanOrEqual(3);
    expect(files.some((f) => f.includes("SEED-chat"))).toBe(true);
    expect(files.some((f) => f.includes("SEED-contacts"))).toBe(true);
  });
});

describe("buildIndex", () => {
  it("builds a complete index from fixtures", () => {
    const index = buildIndex(FIXTURES);
    expect(index.seedCount).toBeGreaterThanOrEqual(3);
    expect(index.version).toBe("1.0.0");
  });

  it("maps capability providers correctly", () => {
    const index = buildIndex(FIXTURES);
    expect(index.capabilityProviders["messaging"]).toContain("seed-chat");
    expect(index.capabilityProviders["identity"]).toContain("seed-contacts");
  });

  it("maps capability consumers correctly", () => {
    const index = buildIndex(FIXTURES);
    expect(index.capabilityConsumers["identity"]).toContain("seed-chat");
    expect(index.capabilityConsumers["storage"]).toContain("seed-chat");
  });

  it("detects unmet dependencies", () => {
    const index = buildIndex(FIXTURES);
    // seed-chat depends on seed-identity which doesn't exist in fixtures
    expect(index.unmetDependencies["seed-chat"]).toContain("seed-identity");
  });

  it("detects conflict pairs", () => {
    const index = buildIndex(FIXTURES);
    const chatConflict = index.conflictPairs.find(
      (p) => (p.seedA === "seed-alt-chat" && p.seedB === "seed-chat") ||
             (p.seedA === "seed-chat" && p.seedB === "seed-alt-chat")
    );
    expect(chatConflict).toBeDefined();
  });

  it("detects capability overlap conflicts", () => {
    const index = buildIndex(FIXTURES);
    const overlapConflict = index.conflictPairs.find(
      (p) => p.reason.includes("capability") && p.reason.includes("messaging")
    );
    expect(overlapConflict).toBeDefined();
  });
});
