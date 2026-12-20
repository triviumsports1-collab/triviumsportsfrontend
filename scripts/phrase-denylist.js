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
];
const SCAN_FILES = ["lib/seo.ts", "lib/schema.ts", "lib/site.ts", "app/robots.ts", "app/sitemap.ts", "app/layout.tsx", "app/kiosk/page.tsx", "components/saas/venue-screen.tsx",
  "app/login/page.tsx", "components/saas/login-form.tsx", "components/saas/login-code-form.tsx",
  "app/forgot-password/page.tsx", "app/reset-password/page.tsx", "app/verify-email/page.tsx", "components/saas/account-page.tsx",
  "components/saas/forgot-password-form.tsx", "components/saas/reset-password-form.tsx", "components/saas/confirm-email-form.tsx",
  "app/invite/page.tsx", "components/saas/accept-invitation-form.tsx"];
const EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".md", ".css", ".html"]);
const SKIP_DIR_NAMES = new Set(["node_modules", ".next", "dist", "coverage"]);

const TERMS = [
  { label: "EOR", pattern: /\beor\b/i },
  { label: "employer of record", pattern: /employer\s+of\s+record/i },
  { label: "payroll", pattern: /\bpayroll\b/i },
  { label: "markup", pattern: /\bmarkup\b/i },
  { label: "bill rate", pattern: /\bbill\s+rate\b/i },
  { label: "pay rate", pattern: /\bpay\s+rate\b/i },
  { label: "Stripe", pattern: /\bstripe\b/i },
];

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
 */
const COMPLIANCE_TERMS = [
  { label: "sponsor/sponsorship", pattern: /\bsponsor/i, allow: [] },
  {
    label: "guarantee",
    pattern: /\bguarantee/i,
    allow: [
      "with no guarantee of ranking outcomes",
      "It is not guaranteed.",
      "Do you guarantee ranking points or college recruiting outcomes?",
    ],
  },
  { label: "legal support/clarity", pattern: /\blegal\s+(support|clarity)\b/i, allow: [] },
  // Case-sensitive and hyphenated so Tailwind classes (p-1.5) and object keys (p1:) never match.
  { label: "O-1 / P-1 visa category", pattern: /\b[OP]-1[ABS]?\b/, allow: [] },
  { label: "H-1B visa category", pattern: /\bH-?1B\b/, allow: [] },
];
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

function scanFile(absFile) {
  const content = fs.readFileSync(absFile, "utf8");
  const lines = content.split(/\r?\n/);
  const rel = path.relative(ROOT, absFile).replaceAll("\\", "/");
  const complianceExempt = COMPLIANCE_EXEMPT_DIRS.some((dir) => rel.startsWith(dir));
  lines.forEach((line, index) => {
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
