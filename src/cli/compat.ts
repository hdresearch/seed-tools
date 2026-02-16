#!/usr/bin/env node
/**
 * CLI: seed-compat — Analyze compatibility between two seeds
 * 
 * Usage:
 *   seed-compat SEED-chat.md SEED-contacts.md
 */

import { analyzeCompatFiles, type CompatResult } from "../compat.js";

const BOLD = "\x1b[1m";
const RESET = "\x1b[0m";
const RED = "\x1b[31m";
const GREEN = "\x1b[32m";
const YELLOW = "\x1b[33m";

function printResult(result: CompatResult): void {
  console.log(`\n${BOLD}Compatibility Analysis${RESET}`);
  console.log(`  Seed A: ${result.seedA.name} (${result.seedA.id})`);
  console.log(`  Seed B: ${result.seedB.name} (${result.seedB.id})`);
  console.log();

  // Compatibility status
  if (result.compatible) {
    console.log(`${GREEN}✅ Compatible${RESET}`);
  } else {
    console.log(`${RED}❌ Incompatible${RESET}`);
  }
  console.log();

  // Conflicts
  if (result.conflicts.length > 0) {
    console.log(`${BOLD}Conflicts:${RESET}`);
    for (const c of result.conflicts) {
      const color = c.severity === "error" ? RED : YELLOW;
      console.log(`  ${color}${c.severity.toUpperCase()}${RESET} [${c.type}]: ${c.description}`);
    }
    console.log();
  }

  // Capability analysis
  const caps = result.capabilities;
  console.log(`${BOLD}Capabilities:${RESET}`);
  if (caps.sharedProvided.length > 0) {
    console.log(`  ${YELLOW}Shared (both provide):${RESET} ${caps.sharedProvided.join(", ")}`);
  }
  if (caps.aRequiredBProvides.length > 0) {
    console.log(`  ${GREEN}A requires, B provides:${RESET} ${caps.aRequiredBProvides.join(", ")}`);
  }
  if (caps.bRequiredAProvides.length > 0) {
    console.log(`  ${GREEN}B requires, A provides:${RESET} ${caps.bRequiredAProvides.join(", ")}`);
  }
  if (caps.aUnmetRequirements.length > 0) {
    console.log(`  ${RED}A unmet requirements:${RESET} ${caps.aUnmetRequirements.join(", ")}`);
  }
  if (caps.bUnmetRequirements.length > 0) {
    console.log(`  ${RED}B unmet requirements:${RESET} ${caps.bUnmetRequirements.join(", ")}`);
  }
  console.log();

  // Satisfaction
  console.log(`${BOLD}Requirement Satisfaction:${RESET}`);
  console.log(`  A satisfies B: ${result.aSatisfiesB ? GREEN + "yes" : RED + "no"}${RESET}`);
  console.log(`  B satisfies A: ${result.bSatisfiesA ? GREEN + "yes" : RED + "no"}${RESET}`);
  console.log();

  console.log(`${BOLD}Summary:${RESET}`);
  console.log(result.summary);
}

function main() {
  const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const jsonMode = process.argv.includes("--json");

  if (args.length < 2 || process.argv.includes("--help") || process.argv.includes("-h")) {
    console.log(`
${BOLD}seed-compat${RESET} — Analyze compatibility between two seeds

Usage:
  seed-compat SEED-A.md SEED-B.md

Options:
  --json    Output as JSON
  -h, --help
`);
    process.exit(args.length < 2 && !process.argv.includes("-h") ? 1 : 0);
  }

  const result = analyzeCompatFiles(args[0], args[1]);

  if ("error" in result) {
    console.error(`Error: ${result.error}`);
    process.exit(1);
  }

  if (jsonMode) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    printResult(result);
  }

  process.exit(result.compatible ? 0 : 1);
}

main();
