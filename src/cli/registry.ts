#!/usr/bin/env node
/**
 * CLI: seed-registry — Build a registry index from SEED.md files
 * 
 * Usage:
 *   seed-registry ./
 */

import { resolve } from "node:path";
import { buildIndex } from "../registry.js";

const BOLD = "\x1b[1m";
const RESET = "\x1b[0m";
const GREEN = "\x1b[32m";
const YELLOW = "\x1b[33m";
const RED = "\x1b[31m";

function main() {
  const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const jsonMode = process.argv.includes("--json");

  if (args.length === 0 || process.argv.includes("--help") || process.argv.includes("-h")) {
    console.log(`
${BOLD}seed-registry${RESET} — Build a registry index from SEED.md files

Usage:
  seed-registry ./           Scan directory for seeds
  seed-registry ./seeds/     Scan specific directory

Options:
  --json    Output full JSON index (default: human-readable summary)
  -h, --help
`);
    process.exit(args.length === 0 && !process.argv.includes("-h") ? 1 : 0);
  }

  const dirPath = resolve(args[0]);
  const index = buildIndex(dirPath);

  if (jsonMode) {
    console.log(JSON.stringify(index, null, 2));
    return;
  }

  // Human-readable output
  console.log(`\n${BOLD}Seed Registry Index${RESET}`);
  console.log(`  Directory: ${dirPath}`);
  console.log(`  Seeds found: ${index.seedCount}`);
  console.log(`  Generated: ${index.generated}`);
  console.log();

  // List seeds
  if (index.seeds.length > 0) {
    console.log(`${BOLD}Seeds:${RESET}`);
    for (const seed of index.seeds) {
      const status = seed.status || "unknown";
      const statusColor = status === "stable" ? GREEN : status === "draft" ? YELLOW : RESET;
      console.log(`  ${seed.id} — ${seed.name} v${seed.version} [${statusColor}${status}${RESET}]`);
      if (seed.capabilitiesProvided.length > 0) {
        console.log(`    provides: ${seed.capabilitiesProvided.join(", ")}`);
      }
      if (seed.capabilitiesRequired.length > 0) {
        console.log(`    requires: ${seed.capabilitiesRequired.join(", ")}`);
      }
    }
    console.log();
  }

  // Capability map
  const allCaps = new Set([
    ...Object.keys(index.capabilityProviders),
    ...Object.keys(index.capabilityConsumers),
  ]);
  if (allCaps.size > 0) {
    console.log(`${BOLD}Capabilities:${RESET}`);
    for (const cap of [...allCaps].sort()) {
      const providers = index.capabilityProviders[cap] || [];
      const consumers = index.capabilityConsumers[cap] || [];
      console.log(`  ${cap}`);
      if (providers.length > 0) console.log(`    ${GREEN}provided by:${RESET} ${providers.join(", ")}`);
      if (consumers.length > 0) console.log(`    ${YELLOW}required by:${RESET} ${consumers.join(", ")}`);
    }
    console.log();
  }

  // Unmet dependencies
  const unmetEntries = Object.entries(index.unmetDependencies);
  if (unmetEntries.length > 0) {
    console.log(`${RED}${BOLD}Unmet Dependencies:${RESET}`);
    for (const [seedId, deps] of unmetEntries) {
      console.log(`  ${seedId}: missing ${deps.join(", ")}`);
    }
    console.log();
  }

  // Conflicts
  if (index.conflictPairs.length > 0) {
    console.log(`${YELLOW}${BOLD}Conflicts:${RESET}`);
    for (const pair of index.conflictPairs) {
      console.log(`  ${pair.seedA} ↔ ${pair.seedB}: ${pair.reason}`);
    }
    console.log();
  }
}

main();
