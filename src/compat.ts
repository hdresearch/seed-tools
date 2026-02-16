/**
 * Seed Compatibility Analyzer — checks capability overlap, 
 * conflicts, and dependency satisfaction between seeds.
 */

import { parseSeedFile, type ParsedSeed } from "./parser.js";

export interface CapabilityOverlap {
  /** Capabilities both seeds provide */
  sharedProvided: string[];
  /** Capabilities A requires that B provides */
  aRequiredBProvides: string[];
  /** Capabilities B requires that A provides */
  bRequiredAProvides: string[];
  /** Capabilities A requires that B does NOT provide */
  aUnmetRequirements: string[];
  /** Capabilities B requires that A does NOT provide */
  bUnmetRequirements: string[];
}

export interface ConflictInfo {
  type: "explicit" | "protocol_clash" | "capability_overlap";
  description: string;
  severity: "error" | "warning";
}

export interface CompatResult {
  seedA: { id: string; name: string; filePath: string };
  seedB: { id: string; name: string; filePath: string };
  compatible: boolean;
  capabilities: CapabilityOverlap;
  conflicts: ConflictInfo[];
  /** Can A satisfy B's requirements? */
  aSatisfiesB: boolean;
  /** Can B satisfy A's requirements? */
  bSatisfiesA: boolean;
  summary: string;
}

function getArray(seed: ParsedSeed, field: string): string[] {
  const val = seed.frontmatter[field];
  return Array.isArray(val) ? val.filter((v): v is string => typeof v === "string") : [];
}

function getString(seed: ParsedSeed, field: string): string {
  const val = seed.frontmatter[field];
  return typeof val === "string" ? val : "";
}

/**
 * Analyze compatibility between two seeds.
 */
export function analyzeCompat(seedA: ParsedSeed, seedB: ParsedSeed): CompatResult {
  const aProvided = getArray(seedA, "capabilities_provided");
  const aRequired = getArray(seedA, "capabilities_required");
  const bProvided = getArray(seedB, "capabilities_provided");
  const bRequired = getArray(seedB, "capabilities_required");
  const aConflicts = getArray(seedA, "conflicts");
  const bConflicts = getArray(seedB, "conflicts");
  const aProtocol = getString(seedA, "protocol");
  const bProtocol = getString(seedB, "protocol");
  const aId = getString(seedA, "id") || seedA.filePath;
  const bId = getString(seedB, "id") || seedB.filePath;
  const aName = getString(seedA, "name") || aId;
  const bName = getString(seedB, "name") || bId;

  // Capability overlap analysis
  const sharedProvided = aProvided.filter((c) => bProvided.includes(c));
  const aRequiredBProvides = aRequired.filter((c) => bProvided.includes(c));
  const bRequiredAProvides = bRequired.filter((c) => aProvided.includes(c));
  const aUnmetRequirements = aRequired.filter((c) => !bProvided.includes(c));
  const bUnmetRequirements = bRequired.filter((c) => !aProvided.includes(c));

  const capabilities: CapabilityOverlap = {
    sharedProvided,
    aRequiredBProvides,
    bRequiredAProvides,
    aUnmetRequirements,
    bUnmetRequirements,
  };

  // Conflict detection
  const conflicts: ConflictInfo[] = [];

  // Explicit conflicts
  if (aConflicts.includes(bId)) {
    conflicts.push({
      type: "explicit",
      description: `${aName} explicitly conflicts with ${bName}`,
      severity: "error",
    });
  }
  if (bConflicts.includes(aId)) {
    conflicts.push({
      type: "explicit",
      description: `${bName} explicitly conflicts with ${aName}`,
      severity: "error",
    });
  }

  // Protocol clash — two seeds claiming the same protocol
  if (aProtocol && bProtocol && aProtocol === bProtocol) {
    conflicts.push({
      type: "protocol_clash",
      description: `Both seeds claim protocol "${aProtocol}"`,
      severity: "warning",
    });
  }

  // Capability overlap warning — both providing the same capability
  if (sharedProvided.length > 0) {
    conflicts.push({
      type: "capability_overlap",
      description: `Both seeds provide: ${sharedProvided.join(", ")}`,
      severity: "warning",
    });
  }

  const aSatisfiesB = bRequired.length === 0 || bRequired.every((c) => aProvided.includes(c));
  const bSatisfiesA = aRequired.length === 0 || aRequired.every((c) => bProvided.includes(c));
  const hasBlockingConflicts = conflicts.some((c) => c.severity === "error");
  const compatible = !hasBlockingConflicts;

  // Generate summary
  const summaryParts: string[] = [];
  if (compatible) {
    summaryParts.push(`✅ ${aName} and ${bName} are compatible.`);
  } else {
    summaryParts.push(`❌ ${aName} and ${bName} have conflicts.`);
  }
  if (bSatisfiesA) {
    summaryParts.push(`${bName} satisfies all requirements of ${aName}.`);
  } else if (aRequired.length > 0) {
    summaryParts.push(`${bName} does NOT satisfy ${aName}'s requirements: ${aUnmetRequirements.join(", ")}`);
  }
  if (aSatisfiesB) {
    summaryParts.push(`${aName} satisfies all requirements of ${bName}.`);
  } else if (bRequired.length > 0) {
    summaryParts.push(`${aName} does NOT satisfy ${bName}'s requirements: ${bUnmetRequirements.join(", ")}`);
  }
  if (sharedProvided.length > 0) {
    summaryParts.push(`⚠️  Shared capabilities: ${sharedProvided.join(", ")}`);
  }

  return {
    seedA: { id: aId, name: aName, filePath: seedA.filePath },
    seedB: { id: bId, name: bName, filePath: seedB.filePath },
    compatible,
    capabilities,
    conflicts,
    aSatisfiesB,
    bSatisfiesA,
    summary: summaryParts.join("\n"),
  };
}

/**
 * Analyze compatibility between two seed files.
 */
export function analyzeCompatFiles(fileA: string, fileB: string): CompatResult | { error: string } {
  const resultA = parseSeedFile(fileA);
  if (!resultA.seed) {
    return { error: `Cannot parse ${fileA}: ${resultA.errors.map((e) => e.message).join(", ")}` };
  }
  const resultB = parseSeedFile(fileB);
  if (!resultB.seed) {
    return { error: `Cannot parse ${fileB}: ${resultB.errors.map((e) => e.message).join(", ")}` };
  }
  return analyzeCompat(resultA.seed, resultB.seed);
}
