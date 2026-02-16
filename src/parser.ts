/**
 * SEED.md parser — extracts TOML frontmatter and markdown body.
 * 
 * Format:
 * +++
 * id = "seed-chat"
 * name = "Chat"
 * ...
 * +++
 * 
 * # Markdown body
 */

import { readFileSync } from "node:fs";
import * as TOML from "@iarna/toml";

export interface SeedFrontmatter {
  // Required fields (spec v0.5)
  id?: string;
  name?: string;
  version?: string;
  spec_version?: string;
  spec_url?: string;
  spec_checksum?: string;

  // Common optional fields
  description?: string;
  author?: string;
  license?: string;
  status?: string;
  tags?: string[];
  
  // Capability declarations
  capabilities_provided?: string[];
  capabilities_required?: string[];
  
  // Dependencies
  dependencies?: string[];
  conflicts?: string[];
  
  // Protocol
  protocol?: string;
  
  // Catch-all for unknown fields
  [key: string]: unknown;
}

export interface ParsedSeed {
  frontmatter: SeedFrontmatter;
  body: string;
  raw: string;
  filePath: string;
}

export interface ParseError {
  message: string;
  line?: number;
}

export interface ParseResult {
  seed: ParsedSeed | null;
  errors: ParseError[];
}

/**
 * Parse a SEED.md file from a string.
 */
export function parseSeed(content: string, filePath: string = "<stdin>"): ParseResult {
  const errors: ParseError[] = [];
  
  // Find +++ delimiters
  const plusRegex = /^\+\+\+\s*$/gm;
  const matches: { index: number; line: number }[] = [];
  let match: RegExpExecArray | null;
  
  while ((match = plusRegex.exec(content)) !== null) {
    const line = content.substring(0, match.index).split("\n").length;
    matches.push({ index: match.index, line });
  }
  
  if (matches.length < 2) {
    errors.push({
      message: "Missing TOML frontmatter delimiters (+++). Expected two +++ lines.",
      line: 1,
    });
    return { seed: null, errors };
  }
  
  const tomlStart = matches[0].index + matches[0].toString().length;
  const tomlStr = content.substring(
    content.indexOf("\n", matches[0].index) + 1,
    matches[1].index
  );
  const body = content.substring(content.indexOf("\n", matches[1].index) + 1);
  
  let frontmatter: SeedFrontmatter;
  try {
    frontmatter = TOML.parse(tomlStr) as unknown as SeedFrontmatter;
  } catch (e: any) {
    errors.push({
      message: `TOML parse error: ${e.message}`,
      line: matches[0].line + (e.line || 0),
    });
    return { seed: null, errors };
  }
  
  return {
    seed: {
      frontmatter,
      body: body.trim(),
      raw: content,
      filePath,
    },
    errors,
  };
}

/**
 * Parse a SEED.md file from disk.
 */
export function parseSeedFile(filePath: string): ParseResult {
  let content: string;
  try {
    content = readFileSync(filePath, "utf-8");
  } catch (e: any) {
    return {
      seed: null,
      errors: [{ message: `Cannot read file: ${e.message}` }],
    };
  }
  return parseSeed(content, filePath);
}
