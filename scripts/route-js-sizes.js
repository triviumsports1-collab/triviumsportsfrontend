#!/usr/bin/env node
/**
 * First-load JavaScript of every dashboard page, gzipped, from the last `next build`.
 *   node scripts/route-js-sizes.js [out.json]          save the sizes
 *   node scripts/route-js-sizes.js --compare base.json exit 1 when a page grew by more than 5%
 */
const fs = require("fs");
const path = require("path");
const { gzipSync } = require("zlib");

const ROOT = path.join(__dirname, "..");
const STATS = path.join(ROOT, ".next", "diagnostics", "route-bundle-stats.json");
const ALLOWED_GROWTH = 1.05;

const seen = new Map();
function gzipped(file) {
  const full = path.join(ROOT, file.replaceAll("\\", "/"));
  if (!seen.has(full)) seen.set(full, gzipSync(fs.readFileSync(full)).length);
  return seen.get(full);
}

const sizes = Object.fromEntries(
  JSON.parse(fs.readFileSync(STATS, "utf8"))
    .filter(({ route }) => route.startsWith("/dashboard"))
    .map(({ route, firstLoadChunkPaths }) => [route, firstLoadChunkPaths.reduce((sum, file) => sum + gzipped(file), 0)])
    .sort(([a], [b]) => a.localeCompare(b)),
);
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} kB`;

const args = process.argv.slice(2);
if (args[0] === "--compare") {
  const base = JSON.parse(fs.readFileSync(args[1], "utf8"));
  let grew = 0;
  for (const [route, size] of Object.entries(sizes)) {
    const before = base[route];
    const over = before !== undefined && size > before * ALLOWED_GROWTH;
    if (over) grew += 1;
    console.log(`${over ? "GREW " : "     "}${route}: ${before === undefined ? "new" : kb(before)} -> ${kb(size)}`);
  }
  process.exit(grew ? 1 : 0);
}
for (const [route, size] of Object.entries(sizes)) console.log(`${route}: ${kb(size)}`);
if (args[0]) fs.writeFileSync(args[0], `${JSON.stringify(sizes, null, 2)}\n`);
