#!/usr/bin/env node

/**
 * VenueVue Theme Audit Script
 * Scans client/src for hardcoded color offenders
 * Reports violations to /tmp/theme-audit.txt
 */

import * as fs from "fs";
import * as path from "path";
import { readdirSync, readFileSync } from "fs";

interface Offender {
  file: string;
  line: number;
  snippet: string;
  type: string;
  isAdmin: boolean;
}

const COLORS_DIR = "client/src";
const OUTPUT_FILE = "/tmp/theme-audit.txt";

// Regex patterns for color detection
const PATTERNS = {
  // Hex colors (#xxxxxx or #xxx) - exclude CSS variables (-- lines)
  hex: /#([a-fA-F0-9]{6}|[a-fA-F0-9]{3})\b/g,
  
  // RGB/RGBA colors
  rgba: /rgba?\s*\(\s*\d+\s*,\s*\d+\s*,\s*\d+/g,
  
  // HSL/HSLA colors
  hsla: /hsla?\s*\(\s*\d+\s*,\s*\d+%\s*,\s*\d+%/g,
  
  // Tailwind literal palette classes
  tailwindLiterals: /\b(bg|text|border|outline|ring|from|via|to)-(slate|gray|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black|neutral)-\d+\b/g,
  
  // Common tailwind utility colors
  tailwindUtilities: /\b(bg-white|text-white|bg-black|text-black|bg-transparent|text-transparent)\b/g,
};

/**
 * Get all files recursively from a directory
 */
function getAllFiles(dir: string): string[] {
  const files: string[] = [];
  const entries = readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    
    if (entry.isDirectory()) {
      // Skip node_modules and hidden directories
      if (!entry.name.startsWith(".") && entry.name !== "node_modules") {
        files.push(...getAllFiles(fullPath));
      }
    } else if (
      entry.name.endsWith(".tsx") ||
      entry.name.endsWith(".ts") ||
      entry.name.endsWith(".css")
    ) {
      files.push(fullPath);
    }
  }

  return files;
}

/**
 * Check if a line is a CSS variable definition
 */
function isCSSVariableDefinition(line: string): boolean {
  return line.includes("--") && (line.includes(":") || line.includes("="));
}

/**
 * Check if line is excluded (comments, imports, etc.)
 */
function isExcludedLine(line: string, fileExt: string): boolean {
  const trimmed = line.trim();
  
  // Exclude comments
  if (trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*")) {
    return true;
  }
  
  // Exclude imports
  if (trimmed.startsWith("import ") || trimmed.startsWith("from ")) {
    return true;
  }
  
  // Exclude CSS variable definitions
  if (isCSSVariableDefinition(line)) {
    return true;
  }
  
  // Exclude TypeScript type definitions
  if (line.includes("type ") || line.includes("interface ")) {
    return true;
  }

  return false;
}

/**
 * Scan a file for color offenders
 */
function scanFile(filePath: string): Offender[] {
  const offenders: Offender[] = [];
  const content = readFileSync(filePath, "utf-8");
  const lines = content.split("\n");
  const relativeFile = path.relative(process.cwd(), filePath);
  const isAdminFile = filePath.includes("admin");
  const fileExt = path.extname(filePath);

  lines.forEach((line, index) => {
    // Skip excluded lines
    if (isExcludedLine(line, fileExt)) {
      return;
    }

    const lineNum = index + 1;

    // Check for hex colors
    const hexMatches = line.matchAll(PATTERNS.hex);
    for (const match of hexMatches) {
      offenders.push({
        file: relativeFile,
        line: lineNum,
        snippet: line.substring(0, 100),
        type: `hex-color: ${match[0]}`,
        isAdmin: isAdminFile,
      });
    }

    // Check for RGB/RGBA colors
    const rgbaMatches = line.matchAll(PATTERNS.rgba);
    for (const match of rgbaMatches) {
      offenders.push({
        file: relativeFile,
        line: lineNum,
        snippet: line.substring(0, 100),
        type: `rgba-color: ${match[0]}`,
        isAdmin: isAdminFile,
      });
    }

    // Check for HSL/HSLA colors
    const hslaMatches = line.matchAll(PATTERNS.hsla);
    for (const match of hslaMatches) {
      offenders.push({
        file: relativeFile,
        line: lineNum,
        snippet: line.substring(0, 100),
        type: `hsla-color: ${match[0]}`,
        isAdmin: isAdminFile,
      });
    }

    // Check for Tailwind literal palette classes
    const tailwindMatches = line.matchAll(PATTERNS.tailwindLiterals);
    for (const match of tailwindMatches) {
      offenders.push({
        file: relativeFile,
        line: lineNum,
        snippet: line.substring(0, 100),
        type: `tailwind-literal: ${match[0]}`,
        isAdmin: isAdminFile,
      });
    }

    // Check for Tailwind utilities
    const tailwindUtilMatches = line.matchAll(PATTERNS.tailwindUtilities);
    for (const match of tailwindUtilMatches) {
      offenders.push({
        file: relativeFile,
        line: lineNum,
        snippet: line.substring(0, 100),
        type: `tailwind-utility: ${match[0]}`,
        isAdmin: isAdminFile,
      });
    }
  });

  return offenders;
}

/**
 * Format offender for reporting
 */
function formatOffender(offender: Offender, index: number): string {
  const adminTag = offender.isAdmin ? " [ADMIN]" : "";
  return (
    `${index + 1}. ${offender.file}:${offender.line}${adminTag}\n` +
    `   Type: ${offender.type}\n` +
    `   Snippet: ${offender.snippet}\n`
  );
}

/**
 * Main audit function
 */
async function runAudit() {
  console.log("🎨 Starting theme audit...\n");

  try {
    // Get all files
    const files = getAllFiles(COLORS_DIR);
    console.log(`📁 Scanning ${files.length} files...\n`);

    // Scan all files
    const allOffenders: Offender[] = [];
    for (const file of files) {
      const offenders = scanFile(file);
      allOffenders.push(...offenders);
    }

    // Separate admin and general offenders
    const adminOffenders = allOffenders.filter((o) => o.isAdmin);
    const generalOffenders = allOffenders.filter((o) => !o.isAdmin);

    // Sort by frequency
    const offendersByType = new Map<string, number>();
    for (const offender of allOffenders) {
      offendersByType.set(
        offender.type,
        (offendersByType.get(offender.type) || 0) + 1
      );
    }

    // Build comprehensive report
    let report = `VenueVue Theme Audit Report\n`;
    report += `Generated: ${new Date().toISOString()}\n`;
    report += `${"=".repeat(60)}\n\n`;

    report += `SUMMARY\n`;
    report += `${"=".repeat(60)}\n`;
    report += `Total Offenders: ${allOffenders.length}\n`;
    report += `General Offenders: ${generalOffenders.length}\n`;
    report += `Admin-Specific Offenders: ${adminOffenders.length}\n\n`;

    report += `OFFENDER TYPES\n`;
    report += `${"=".repeat(60)}\n`;
    const sortedTypes = Array.from(offendersByType.entries()).sort(
      (a, b) => b[1] - a[1]
    );
    for (const [type, count] of sortedTypes) {
      report += `${type}: ${count}\n`;
    }
    report += "\n";

    // Top 50 general offenders
    report += `TOP 50 GENERAL OFFENDERS\n`;
    report += `${"=".repeat(60)}\n`;
    const top50 = generalOffenders.slice(0, 50);
    for (let i = 0; i < top50.length; i++) {
      report += formatOffender(top50[i], i);
    }
    report += "\n";

    // Top 15 admin offenders
    report += `TOP 15 ADMIN-SPECIFIC OFFENDERS\n`;
    report += `${"=".repeat(60)}\n`;
    const top15Admin = adminOffenders.slice(0, 15);
    if (top15Admin.length === 0) {
      report += `✅ No admin-specific color offenders found!\n`;
    } else {
      for (let i = 0; i < top15Admin.length; i++) {
        report += formatOffender(top15Admin[i], i);
      }
    }
    report += "\n";

    // All offenders
    report += `ALL OFFENDERS (${allOffenders.length} total)\n`;
    report += `${"=".repeat(60)}\n`;
    for (let i = 0; i < allOffenders.length; i++) {
      report += formatOffender(allOffenders[i], i);
    }

    // Write report to file
    fs.writeFileSync(OUTPUT_FILE, report);
    console.log(`✅ Full report written to ${OUTPUT_FILE}\n`);

    // Print summary to console
    console.log(`📊 SUMMARY`);
    console.log(`${"=".repeat(60)}`);
    console.log(`Total Offenders: ${allOffenders.length}`);
    console.log(`General Offenders: ${generalOffenders.length}`);
    console.log(`Admin-Specific Offenders: ${adminOffenders.length}\n`);

    console.log(`📈 TOP OFFENDER TYPES`);
    console.log(`${"=".repeat(60)}`);
    for (const [type, count] of sortedTypes.slice(0, 10)) {
      console.log(`${type}: ${count}`);
    }
    console.log("");

    console.log(`🎯 TOP 50 GENERAL OFFENDERS`);
    console.log(`${"=".repeat(60)}`);
    for (let i = 0; i < Math.min(50, generalOffenders.length); i++) {
      const o = generalOffenders[i];
      console.log(
        `${i + 1}. ${o.file}:${o.line} [${o.type}]`
      );
    }
    console.log("");

    if (adminOffenders.length > 0) {
      console.log(`⚠️  TOP 15 ADMIN-SPECIFIC OFFENDERS`);
      console.log(`${"=".repeat(60)}`);
      for (let i = 0; i < Math.min(15, adminOffenders.length); i++) {
        const o = adminOffenders[i];
        console.log(
          `${i + 1}. ${o.file}:${o.line} [${o.type}]`
        );
      }
    } else {
      console.log(`✅ No admin-specific color offenders found!`);
    }

    console.log("\n✨ Audit complete!");
  } catch (error) {
    console.error("❌ Audit failed:", error);
    process.exit(1);
  }
}

// Run if called directly
runAudit().catch((error) => {
  console.error("Error:", error);
  process.exit(1);
});

export { runAudit, scanFile, getAllFiles };
