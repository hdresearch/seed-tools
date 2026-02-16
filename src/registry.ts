/**
 * Seed Registry Index — scans directories for SEED.md files and builds
 * a structured index of capabilities, requirements, and dependencies.
 */

import { readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseSeedFile, type ParsedSeed } from "./parser.js";

export interface SeedEntry {
  id: string;
  name: string;
  version: string;
  description: string;
  status: string;
  author: string;
  specVersion: string;
  protocol: string;
  capabilitiesProvided: string[];
  capabilitiesRequired: string[];
  dependencies: string[];
  conflicts: string[];
  tags: string[];
  filePath: string;
}

export interface SeedIndex {
  version: string;
  generated: string;
  seedCount: number;
  seeds: SeedEntry[];
  /** Map of capability -> seed IDs that provide it */
  capabilityProviders: Record<string, string[]>;
  /** Map of capability -> seed IDs that require it */
  capabilityConsumers: Record<string, string[]>;
  /** Seeds with unmet dependencies */
  unmetDependencies: Record<string, string[]>;
  /** Detected conflicts between seeds */
  conflictPairs: Array<{ seedA: string; seedB: string; reason: string }>;
}

function getString(seed: ParsedSeed, field: string): string {
  const val = seed.frontmatter[field];
  return typeof val === "string" ? val : "";
}

function getArray(seed: ParsedSeed, field: string): string[] {
  const val = seed.frontmatter[field];
  return Array.isArray(val) ? val.filter((v): v is string => typeof v === "string") : [];
}

function seedToEntry(seed: ParsedSeed): SeedEntry {
  return {
    id: getString(seed, "id"),
    name: getString(seed, "name"),
    version: getString(seed, "version"),
    description: getString(seed, "description"),
    status: getString(seed, "status"),
    author: getString(seed, "author"),
    specVersion: getString(seed, "spec_version"),
    protocol: getString(seed, "protocol"),
    capabilitiesProvided: getArray(seed, "capabilities_provided"),
    capabilitiesRequired: getArray(seed, "capabilities_required"),
    dependencies: getArray(seed, "dependencies"),
    conflicts: getArray(seed, "conflicts"),
    tags: getArray(seed, "tags"),
    filePath: seed.filePath,
  };
}

/**
 * Find all SEED*.md files in a directory (recursive, 2 levels deep).
 */
export function findSeedFiles(dirPath: string): string[] {
  const absDir = resolve(dirPath);
  const files: string[] = [];

  function scan(dir: string, depth: number) {
    if (depth > 2) return;
    try {
      const entries = readdirSync(dir);
      for (const entry of entries) {
        const fullPath = join(dir, entry);
        try {
          const stat = statSync(fullPath);
          if (stat.isFile() && /^SEED.*\.md$/i.test(entry)) {
            files.push(fullPath);
          } else if (stat.isDirectory() && !entry.startsWith(".") && entry !== "node_modules") {
            scan(fullPath, depth + 1);
          }
        } catch {}
      }
    } catch {}
  }

  scan(absDir, 0);
  return files;
}

/**
 * Build a seed registry index from a directory.
 */
export function buildIndex(dirPath: string): SeedIndex {
  const seedFiles = findSeedFiles(dirPath);
  const seeds: SeedEntry[] = [];
  const parseErrors: string[] = [];

  for (const file of seedFiles) {
    const result = parseSeedFile(file);
    if (result.seed) {
      seeds.push(seedToEntry(result.seed));
    } else {
      parseErrors.push(`${file}: ${result.errors.map((e) => e.message).join(", ")}`);
    }
  }

  // Build capability maps
  const capabilityProviders: Record<string, string[]> = {};
  const capabilityConsumers: Record<string, string[]> = {};

  for (const seed of seeds) {
    for (const cap of seed.capabilitiesProvided) {
      if (!capabilityProviders[cap]) capabilityProviders[cap] = [];
      capabilityProviders[cap].push(seed.id);
    }
    for (const cap of seed.capabilitiesRequired) {
      if (!capabilityConsumers[cap]) capabilityConsumers[cap] = [];
      capabilityConsumers[cap].push(seed.id);
    }
  }

  // Find unmet dependencies
  const seedIds = new Set(seeds.map((s) => s.id));
  const unmetDependencies: Record<string, string[]> = {};
  for (const seed of seeds) {
    const unmet = seed.dependencies.filter((dep) => !seedIds.has(dep));
    if (unmet.length > 0) {
      unmetDependencies[seed.id] = unmet;
    }
  }

  // Detect conflict pairs
  const conflictPairs: Array<{ seedA: string; seedB: string; reason: string }> = [];
  for (const seed of seeds) {
    for (const conflictId of seed.conflicts) {
      if (seedIds.has(conflictId)) {
        // Avoid duplicate pairs
        const existing = conflictPairs.find(
          (p) => (p.seedA === seed.id && p.seedB === conflictId) ||
                 (p.seedA === conflictId && p.seedB === seed.id)
        );
        if (!existing) {
          conflictPairs.push({
            seedA: seed.id,
            seedB: conflictId,
            reason: `${seed.id} declares conflict with ${conflictId}`,
          });
        }
      }
    }
  }

  // Detect capability clashes (multiple providers of same capability)
  for (const [cap, providers] of Object.entries(capabilityProviders)) {
    if (providers.length > 1) {
      for (let i = 0; i < providers.length; i++) {
        for (let j = i + 1; j < providers.length; j++) {
          const existing = conflictPairs.find(
            (p) => p.seedA === providers[i] && p.seedB === providers[j] && p.reason.includes("capability")
          );
          if (!existing) {
            conflictPairs.push({
              seedA: providers[i],
              seedB: providers[j],
              reason: `Both provide capability "${cap}"`,
            });
          }
        }
      }
    }
  }

  return {
    version: "1.0.0",
    generated: new Date().toISOString(),
    seedCount: seeds.length,
    seeds,
    capabilityProviders,
    capabilityConsumers,
    unmetDependencies,
    conflictPairs,
  };
}
