#!/usr/bin/env node
/**
 * Phrase denylist for public marketing copy (PRD §2.2 / NFR-7).
 * Authenticated SaaS routes are out of scope — they may use operations language.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const SCAN_DIRS = [
  "app/(marketing)",
  "components/marketing",
  "components/seo",
  "components/forms",
  "lib/content",
  "lib/forms",
  "components/blog",
  "lib/blog",
];
const SCAN_FILES = ["lib/seo.ts", "lib/schema.ts", "lib/site.ts", "app/robots.ts", "app/sitemap.ts", "app/layout.tsx", "app/kiosk/page.tsx", "components/saas/venue-screen.tsx",
  "app/login/page.tsx", "components/saas/login-form.tsx", "components/saas/login-code-form.tsx",
  "app/forgot-password/page.tsx", "app/reset-password/page.tsx", "app/verify-email/page.tsx", "components/saas/account-page.tsx",
  "components/saas/forgot-password-form.tsx", "components/saas/reset-password-form.tsx", "components/saas/confirm-email-form.tsx",
  "app/invite/page.tsx", "components/saas/accept-invitation-form.tsx",
  // Text that goes out with shared invite links (WhatsApp, email).
  "lib/saas/invite-message.ts", "components/saas/invite-link-card.tsx"];
const EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".md", ".css", ".html"]);
const SKIP_DIR_NAMES = new Set(["node_modules", ".next", "dist", "coverage"]);

/**
 * The phrases live in denylist-terms.json, which the API also uses to check blog posts before
 * they can be published (docs/blog-cms-plan.md).
 */
const RULES_FILE = path.join(__dirname, "denylist-terms.json");
const rules = JSON.parse(fs.readFileSync(RULES_FILE, "utf8"));
const compile = (terms) =>
  terms.map((term) => ({
    label: term.label,
    pattern: new RegExp(term.pattern, term.ignoreCase ? "i" : ""),
    allow: term.allow ?? [],
  }));

const TERMS = compile(rules.commercial);

/**
 * Immigration / outcome-promise guardrails (SEO strategy task 10). Trivium is a curated
 * placement agency: public copy never promises outcomes, never offers "sponsorship",
 * never names visa categories held for counsel (O-1, P-1, H-1B), and never claims
 * "legal support" / "legal clarity". Only the approved line is allowed:
 * "We work with immigration counsel."
 *
 * `allow` lists exact approved sentences that NEGATE a promise; a line is exempt only
 * when it contains one of them. lib/content/unpublished/ is exempt because it exists to
 * hold counsel-pending drafts that no route may import.
 *
 * O-1, P-1 and H-1B are case-sensitive and hyphenated so Tailwind classes (p-1.5) and object
 * keys (p1:) never match.
 */
const COMPLIANCE_TERMS = compile(rules.compliance);
const COMPLIANCE_EXEMPT_DIRS = ["lib/content/unpublished/"];

function walk(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") && entry.isDirectory()) continue;
    if (SKIP_DIR_NAMES.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, files);
    } else if (EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      files.push(full);
    }
  }
  return files;
}

const hits = [];

/** Payment screens and their wording belong to signed-in dashboards only; public files must not pull them in. */
const DASHBOARD_ONLY = /from\s+["'][^"']*(components\/saas\/payments\/|lib\/saas\/payment-(text|actions))/;

function scanFile(absFile) {
  const content = fs.readFileSync(absFile, "utf8");
  const lines = content.split(/\r?\n/);
  const rel = path.relative(ROOT, absFile).replaceAll("\\", "/");
  const complianceExempt = COMPLIANCE_EXEMPT_DIRS.some((dir) => rel.startsWith(dir));
  lines.forEach((line, index) => {
    if (DASHBOARD_ONLY.test(line)) {
      hits.push({ file: rel, line: index + 1, term: "dashboard-only payment screens", text: line.trim() });
    }
    for (const term of TERMS) {
      if (term.pattern.test(line)) {
        hits.push({ file: rel, line: index + 1, term: term.label, text: line.trim() });
      }
      term.pattern.lastIndex = 0;
    }
    if (complianceExempt) {
      return;
    }
    for (const term of COMPLIANCE_TERMS) {
      if (term.pattern.test(line) && !term.allow.some((approved) => line.includes(approved))) {
        hits.push({ file: rel, line: index + 1, term: term.label, text: line.trim() });
      }
      term.pattern.lastIndex = 0;
    }
  });
}

for (const relDir of SCAN_DIRS) {
  const absDir = path.join(ROOT, relDir);
  for (const file of walk(absDir)) {
    scanFile(file);
  }
}
for (const relFile of SCAN_FILES) {
  const absFile = path.join(ROOT, relFile);
  if (fs.existsSync(absFile)) {
    scanFile(absFile);
  }
}

// The API's copy sits next to this repository on a developer machine. Vercel and CI check out one
// repository at a time, so there is nothing to compare there.
const API_COPY = path.join(ROOT, "..", "triviumsportsbackend", "src", "main", "resources", "denylist-terms.json");
if (fs.existsSync(API_COPY)) {
  const theirs = JSON.parse(fs.readFileSync(API_COPY, "utf8"));
  if (JSON.stringify(theirs) !== JSON.stringify(rules)) {
    console.error("scripts/denylist-terms.json and the API's copy differ. Copy this file over:\n" + API_COPY);
    process.exit(1);
  }
}

if (hits.length > 0) {
  console.error("Phrase denylist failed. Prohibited terms in public marketing copy:\n");
  for (const hit of hits) {
    console.error(`${hit.file}:${hit.line}: [${hit.term}] ${hit.text}`);
  }
  console.error(
    `\n${hits.length} hit(s). Remove EOR/payroll/markup/Stripe language, outcome promises, ` +
      `"sponsorship", "legal support/clarity" and held visa categories (O-1, P-1, H-1B) from public pages.`,
  );
  process.exit(1);
}

console.log("Phrase denylist passed. No prohibited terms on public marketing surfaces.");
process.exit(0);
