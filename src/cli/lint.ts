#!/usr/bin/env node
/**
 * CLI: seed-lint — Lint SEED.md files against spec v0.5
 * 
 * Usage:
 *   seed-lint SEED.md
 *   seed-lint ./         (lint all seeds in directory)
 */

import { resolve, basename } from "node:path";
import { statSync } from "node:fs";
import { lintSeedFile, lintDirectory, type LintResult, type LintDiagnostic } from "../lint.js";

const SEVERITY_COLORS: Record<string, string> = {
  error: "\x1b[31m",   // red
  warning: "\x1b[33m", // yellow
  info: "\x1b[36m",    // cyan
};
const RESET = "\x1b[0m";
const BOLD = "\x1b[1m";

function formatDiagnostic(d: LintDiagnostic): string {
  const color = SEVERITY_COLORS[d.severity] || "";
  const prefix = `${color}${d.severity.toUpperCase()}${RESET}`;
  const field = d.field ? ` [${d.field}]` : "";
  const line = d.line ? ` (line ${d.line})` : "";
  return `  ${prefix}${field}${line}: ${d.message}`;
}

function printResult(result: LintResult): void {
  const icon = result.valid ? "✅" : "❌";
  const name = basename(result.filePath);
  console.log(`\n${icon} ${BOLD}${name}${RESET} (${result.filePath})`);
  
  if (result.diagnostics.length === 0) {
    console.log("  No issues found.");
    return;
  }

  for (const d of result.diagnostics) {
    console.log(formatDiagnostic(d));
  }
}

function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    console.log(`
${BOLD}seed-lint${RESET} — Lint SEED.md files against the fleet seed spec v0.5

Usage:
  seed-lint SEED.md           Lint a single seed file
  seed-lint ./                Lint all SEED*.md files in a directory
  seed-lint file1.md file2.md Lint multiple files

Options:
  --json    Output as JSON
  --strict  Treat warnings as errors
  -h, --help
`);
    process.exit(0);
  }

  const jsonMode = args.includes("--json");
  const strict = args.includes("--strict");
  const paths = args.filter((a) => !a.startsWith("--"));

  const results: LintResult[] = [];

  for (const p of paths) {
    const absPath = resolve(p);
    try {
      const stat = statSync(absPath);
      if (stat.isDirectory()) {
        results.push(...lintDirectory(absPath));
      } else {
        results.push(lintSeedFile(absPath));
      }
    } catch (e: any) {
      results.push({
        filePath: absPath,
        diagnostics: [{ severity: "error", message: e.message }],
        valid: false,
      });
    }
  }

  if (strict) {
    for (const r of results) {
      if (r.diagnostics.some((d) => d.severity === "warning")) {
        r.valid = false;
      }
    }
  }

  if (jsonMode) {
    console.log(JSON.stringify(results, null, 2));
  } else {
    const total = results.length;
    const valid = results.filter((r) => r.valid).length;
    const invalid = total - valid;

    for (const r of results) {
      printResult(r);
    }

    console.log(`\n${BOLD}Summary:${RESET} ${total} seed(s) checked — ${valid} valid, ${invalid} invalid`);
  }

  const hasFailures = results.some((r) => !r.valid);
  process.exit(hasFailures ? 1 : 0);
}

main();
