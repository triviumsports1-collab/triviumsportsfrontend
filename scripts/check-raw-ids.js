#!/usr/bin/env node
/**
 * Dashboards never ask people to type an id, and never show part of one in place of a name (RBAC plan UX-01).
 * Fails when a dashboard file has a visible input named like an id, a label that asks for an id, or an id cut short
 * with slice() for display. Hidden inputs and URLs are fine.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const SCAN_DIRS = ["app/dashboard", "components/saas"];
const RULES = [
  {
    label: "visible input named like an id (use a picker)",
    pattern: /<input\b(?![^>]*type="hidden")[^>]*\bname="[A-Za-z]*Id"/,
  },
  {
    label: "label asking for an id (use a picker)",
    pattern: /(^|>)\s*[A-Z][a-z]+( [a-z]+)? (user )?id(\s*\(|\s*\{|\s*<|\s*$)/,
  },
  { label: "id cut short for display (show a name)", pattern: /(Id|\.id)\.slice\(0,\s*\d+\)|\.slice\(0,\s*\d+\)\}?…/ },
];

function files(dir) {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full)) return [];
  return fs.readdirSync(full, { withFileTypes: true }).flatMap((entry) => {
    const relative = path.join(dir, entry.name);
    if (entry.isDirectory()) return files(relative);
    return /\.(tsx?|jsx?)$/.test(entry.name) ? [relative] : [];
  });
}

const problems = [];
for (const file of SCAN_DIRS.flatMap(files)) {
  // Collapse JSX tags that span lines so attributes are checked together.
  const text = fs.readFileSync(path.join(ROOT, file), "utf8");
  const flat = text.replace(/<input\b[^>]*>/gs, (tag) => tag.replace(/\s+/g, " "));
  for (const rule of RULES) {
    const lines = flat.split("\n");
    lines.forEach((line) => {
      if (rule.pattern.test(line)) problems.push(`${file}: ${rule.label}\n    ${line.trim().slice(0, 160)}`);
    });
  }
}

if (problems.length > 0) {
  console.error(`Raw id check failed (${problems.length}):\n${problems.join("\n")}`);
  process.exit(1);
}
console.log("Raw id check passed.");
