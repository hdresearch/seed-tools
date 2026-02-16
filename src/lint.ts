/**
 * Seed Linter — validates SEED.md files against spec v0.5.
 */

import { readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { parseSeed, parseSeedFile, type ParsedSeed } from "./parser.js";

export type Severity = "error" | "warning" | "info";

export interface LintDiagnostic {
  severity: Severity;
  message: string;
  field?: string;
  line?: number;
}

export interface LintResult {
  filePath: string;
  diagnostics: LintDiagnostic[];
  valid: boolean;
}

// Required fields per spec v0.5
const REQUIRED_FIELDS = [
  "id",
  "name", 
  "version",
  "spec_version",
  "spec_url",
  "spec_checksum",
] as const;

// Optional but recommended fields
const RECOMMENDED_FIELDS = [
  "description",
  "author",
  "status",
  "capabilities_provided",
] as const;

// Valid status values
const VALID_STATUSES = ["draft", "experimental", "stable", "deprecated", "archived"];

// Valid spec versions
const VALID_SPEC_VERSIONS = ["0.1", "0.2", "0.3", "0.4", "0.5"];

/**
 * Lint a parsed seed document.
 */
export function lintSeed(seed: ParsedSeed): LintDiagnostic[] {
  const diags: LintDiagnostic[] = [];
  const fm = seed.frontmatter;

  // Check required fields
  for (const field of REQUIRED_FIELDS) {
    if (fm[field] === undefined || fm[field] === null || fm[field] === "") {
      diags.push({
        severity: "error",
        message: `Missing required field: ${field}`,
        field,
      });
    }
  }

  // Check recommended fields
  for (const field of RECOMMENDED_FIELDS) {
    if (fm[field] === undefined || fm[field] === null) {
      diags.push({
        severity: "warning",
        message: `Missing recommended field: ${field}`,
        field,
      });
    }
  }

  // Validate id format (lowercase, hyphens, must start with "seed-")
  if (fm.id && typeof fm.id === "string") {
    if (!/^seed-[a-z0-9-]+$/.test(fm.id)) {
      diags.push({
        severity: "error",
        message: `Invalid id format: "${fm.id}". Must match pattern: seed-[a-z0-9-]+`,
        field: "id",
      });
    }
  }

  // Validate version (semver-ish)
  if (fm.version && typeof fm.version === "string") {
    if (!/^\d+\.\d+(\.\d+)?(-[a-zA-Z0-9.]+)?$/.test(fm.version)) {
      diags.push({
        severity: "warning",
        message: `Version "${fm.version}" doesn't look like semver`,
        field: "version",
      });
    }
  }

  // Validate spec_version
  if (fm.spec_version && typeof fm.spec_version === "string") {
    if (!VALID_SPEC_VERSIONS.includes(fm.spec_version)) {
      diags.push({
        severity: "warning",
        message: `Unknown spec_version: "${fm.spec_version}". Known versions: ${VALID_SPEC_VERSIONS.join(", ")}`,
        field: "spec_version",
      });
    }
  }

  // Validate spec_checksum format (SHA-256 hex)
  if (fm.spec_checksum && typeof fm.spec_checksum === "string") {
    if (!/^[a-f0-9]{64}$/.test(fm.spec_checksum)) {
      diags.push({
        severity: "error",
        message: `spec_checksum must be a 64-character lowercase hex SHA-256 hash`,
        field: "spec_checksum",
      });
    }
  }

  // Validate status
  if (fm.status && typeof fm.status === "string") {
    if (!VALID_STATUSES.includes(fm.status)) {
      diags.push({
        severity: "warning",
        message: `Unknown status: "${fm.status}". Expected one of: ${VALID_STATUSES.join(", ")}`,
        field: "status",
      });
    }
  }

  // Validate capabilities arrays
  for (const capField of ["capabilities_provided", "capabilities_required"] as const) {
    const val = fm[capField];
    if (val !== undefined) {
      if (!Array.isArray(val)) {
        diags.push({
          severity: "error",
          message: `${capField} must be an array of strings`,
          field: capField,
        });
      } else {
        for (const cap of val) {
          if (typeof cap !== "string") {
            diags.push({
              severity: "error",
              message: `${capField} items must be strings, found: ${typeof cap}`,
              field: capField,
            });
          }
        }
      }
    }
  }

  // Validate dependencies array
  if (fm.dependencies !== undefined) {
    if (!Array.isArray(fm.dependencies)) {
      diags.push({
        severity: "error",
        message: "dependencies must be an array of seed IDs",
        field: "dependencies",
      });
    }
  }

  // Validate conflicts array
  if (fm.conflicts !== undefined) {
    if (!Array.isArray(fm.conflicts)) {
      diags.push({
        severity: "error",
        message: "conflicts must be an array of seed IDs",
        field: "conflicts",
      });
    }
  }

  // Check body has content
  if (!seed.body || seed.body.trim().length === 0) {
    diags.push({
      severity: "warning",
      message: "Seed has no markdown body content",
    });
  }

  // Check body has a heading
  if (seed.body && !seed.body.match(/^#{1,3}\s/m)) {
    diags.push({
      severity: "info",
      message: "Seed body has no markdown headings — consider adding structure",
    });
  }

  return diags;
}

/**
 * Lint a SEED.md file.
 */
export function lintSeedFile(filePath: string): LintResult {
  const parseResult = parseSeedFile(filePath);
  
  if (parseResult.errors.length > 0) {
    return {
      filePath,
      diagnostics: parseResult.errors.map((e) => ({
        severity: "error" as Severity,
        message: e.message,
        line: e.line,
      })),
      valid: false,
    };
  }

  const diagnostics = lintSeed(parseResult.seed!);
  const hasErrors = diagnostics.some((d) => d.severity === "error");

  return {
    filePath,
    diagnostics,
    valid: !hasErrors,
  };
}

/**
 * Lint all SEED*.md files in a directory.
 */
export function lintDirectory(dirPath: string): LintResult[] {
  const absDir = resolve(dirPath);
  const results: LintResult[] = [];

  try {
    const entries = readdirSync(absDir);
    const seedFiles = entries.filter(
      (f) => f.match(/^SEED.*\.md$/i) || f.match(/^seed.*\.md$/i)
    );

    if (seedFiles.length === 0) {
      // Check subdirectories
      for (const entry of entries) {
        const entryPath = join(absDir, entry);
        try {
          if (statSync(entryPath).isDirectory()) {
            const subEntries = readdirSync(entryPath);
            const subSeeds = subEntries.filter(
              (f) => f.match(/^SEED.*\.md$/i)
            );
            for (const sf of subSeeds) {
              results.push(lintSeedFile(join(entryPath, sf)));
            }
          }
        } catch {}
      }
    } else {
      for (const f of seedFiles) {
        results.push(lintSeedFile(join(absDir, f)));
      }
    }
  } catch (e: any) {
    results.push({
      filePath: dirPath,
      diagnostics: [{ severity: "error", message: `Cannot read directory: ${e.message}` }],
      valid: false,
    });
  }

  return results;
}

/**
 * Compute SHA-256 checksum of a string or file.
 */
export function sha256(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}
