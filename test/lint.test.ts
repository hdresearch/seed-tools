import { describe, it, expect } from "vitest";
import { lintSeedFile, lintDirectory } from "../src/lint.js";
import { join } from "node:path";

const FIXTURES = join(import.meta.dirname, "fixtures");

describe("lintSeedFile", () => {
  it("validates a correct seed file", () => {
    const result = lintSeedFile(join(FIXTURES, "SEED-chat.md"));
    expect(result.valid).toBe(true);
    // May have warnings but no errors
    const errors = result.diagnostics.filter((d) => d.severity === "error");
    expect(errors).toHaveLength(0);
  });

  it("catches missing required fields", () => {
    const result = lintSeedFile(join(FIXTURES, "SEED-broken.md"));
    expect(result.valid).toBe(false);
    const errorFields = result.diagnostics
      .filter((d) => d.severity === "error")
      .map((d) => d.field)
      .filter(Boolean);
    expect(errorFields).toContain("id");
    expect(errorFields).toContain("spec_version");
    expect(errorFields).toContain("spec_url");
    expect(errorFields).toContain("spec_checksum");
  });

  it("warns on missing recommended fields", () => {
    const result = lintSeedFile(join(FIXTURES, "SEED-broken.md"));
    const warnings = result.diagnostics.filter((d) => d.severity === "warning");
    expect(warnings.length).toBeGreaterThan(0);
  });

  it("validates id format", () => {
    const result = lintSeedFile(join(FIXTURES, "SEED-chat.md"));
    // seed-chat is valid format, so no id format error
    const idErrors = result.diagnostics.filter(
      (d) => d.field === "id" && d.severity === "error"
    );
    expect(idErrors).toHaveLength(0);
  });
});

describe("lintDirectory", () => {
  it("lints all seed files in fixtures directory", () => {
    const results = lintDirectory(FIXTURES);
    expect(results.length).toBeGreaterThanOrEqual(3);
    
    const chatResult = results.find((r) => r.filePath.includes("SEED-chat"));
    expect(chatResult).toBeDefined();
    expect(chatResult!.valid).toBe(true);

    const brokenResult = results.find((r) => r.filePath.includes("SEED-broken"));
    expect(brokenResult).toBeDefined();
    expect(brokenResult!.valid).toBe(false);
  });
});
