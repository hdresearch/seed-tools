import { describe, it, expect } from "vitest";
import { analyzeCompatFiles } from "../src/compat.js";
import { join } from "node:path";

const FIXTURES = join(import.meta.dirname, "fixtures");

describe("analyzeCompatFiles", () => {
  it("detects that contacts satisfies chat's identity requirement", () => {
    const result = analyzeCompatFiles(
      join(FIXTURES, "SEED-chat.md"),
      join(FIXTURES, "SEED-contacts.md")
    );
    expect("error" in result).toBe(false);
    if ("error" in result) return;

    // Contacts provides identity, which chat requires
    expect(result.capabilities.aRequiredBProvides).toContain("identity");
    expect(result.bSatisfiesA).toBe(false); // chat also needs storage
    expect(result.compatible).toBe(true); // no blocking conflicts
  });

  it("detects explicit conflicts", () => {
    const result = analyzeCompatFiles(
      join(FIXTURES, "SEED-chat.md"),
      join(FIXTURES, "SEED-conflict.md")
    );
    expect("error" in result).toBe(false);
    if ("error" in result) return;

    expect(result.compatible).toBe(false);
    const explicit = result.conflicts.filter((c) => c.type === "explicit");
    expect(explicit.length).toBeGreaterThan(0);
  });

  it("detects capability overlap", () => {
    const result = analyzeCompatFiles(
      join(FIXTURES, "SEED-chat.md"),
      join(FIXTURES, "SEED-conflict.md")
    );
    if ("error" in result) return;

    expect(result.capabilities.sharedProvided).toContain("messaging");
    expect(result.capabilities.sharedProvided).toContain("threads");
  });

  it("detects protocol clash", () => {
    const result = analyzeCompatFiles(
      join(FIXTURES, "SEED-chat.md"),
      join(FIXTURES, "SEED-conflict.md")
    );
    if ("error" in result) return;

    const protocolConflicts = result.conflicts.filter((c) => c.type === "protocol_clash");
    expect(protocolConflicts.length).toBeGreaterThan(0);
  });

  it("returns error for unparseable files", () => {
    const result = analyzeCompatFiles("/nonexistent.md", join(FIXTURES, "SEED-chat.md"));
    expect("error" in result).toBe(true);
  });
});
