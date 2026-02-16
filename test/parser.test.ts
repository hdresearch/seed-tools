import { describe, it, expect } from "vitest";
import { parseSeed, parseSeedFile } from "../src/parser.js";
import { join } from "node:path";

const FIXTURES = join(import.meta.dirname, "fixtures");

describe("parseSeed", () => {
  it("parses valid SEED.md content", () => {
    const content = `+++
id = "seed-test"
name = "Test"
version = "1.0.0"
+++

# Test Seed

Body content here.`;

    const result = parseSeed(content);
    expect(result.errors).toHaveLength(0);
    expect(result.seed).not.toBeNull();
    expect(result.seed!.frontmatter.id).toBe("seed-test");
    expect(result.seed!.frontmatter.name).toBe("Test");
    expect(result.seed!.body).toContain("# Test Seed");
  });

  it("returns error for missing delimiters", () => {
    const result = parseSeed("# No frontmatter");
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.seed).toBeNull();
  });

  it("returns error for invalid TOML", () => {
    const content = `+++
id = "broken
+++
`;
    const result = parseSeed(content);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0].message).toContain("TOML");
  });

  it("parses arrays in frontmatter", () => {
    const content = `+++
id = "seed-arrays"
capabilities_provided = ["a", "b", "c"]
tags = ["core"]
+++

Body.`;

    const result = parseSeed(content);
    expect(result.seed!.frontmatter.capabilities_provided).toEqual(["a", "b", "c"]);
    expect(result.seed!.frontmatter.tags).toEqual(["core"]);
  });
});

describe("parseSeedFile", () => {
  it("parses a fixture file", () => {
    const result = parseSeedFile(join(FIXTURES, "SEED-chat.md"));
    expect(result.errors).toHaveLength(0);
    expect(result.seed!.frontmatter.id).toBe("seed-chat");
    expect(result.seed!.frontmatter.capabilities_provided).toContain("messaging");
  });

  it("returns error for missing file", () => {
    const result = parseSeedFile("/nonexistent/SEED.md");
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.seed).toBeNull();
  });
});
