/**
 * seed-tools — Linter, compatibility analyzer, and registry for AI fleet seeds
 */

export { parseSeed, parseSeedFile, type ParsedSeed, type SeedFrontmatter, type ParseResult } from "./parser.js";
export { lintSeed, lintSeedFile, lintDirectory, sha256, type LintResult, type LintDiagnostic, type Severity } from "./lint.js";
export { analyzeCompat, analyzeCompatFiles, type CompatResult, type CapabilityOverlap, type ConflictInfo } from "./compat.js";
export { buildIndex, findSeedFiles, type SeedIndex, type SeedEntry } from "./registry.js";
