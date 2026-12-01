/**
 * `npm run lint:design`: fails if code bypasses the design tokens or uses
 * anything from the banned list in design/DESIGN.md.
 *
 * Scans src/ (except the generated src/styles/tokens.*). design/ is the source
 * of truth and is not scanned.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export type Rule = { id: string; message: string; pattern: RegExp; files?: RegExp };

const DEFAULT_PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white";
const COLOR_UTILS =
  "bg|text|border|ring|fill|stroke|from|to|via|outline|decoration|shadow|accent|caret|divide|placeholder|ring-offset";

export const RULES: Rule[] = [
  {
    id: "arbitrary-value",
    message: "Arbitrary Tailwind value. Use a token (add one to design/tokens.json if needed).",
    pattern: /(?<![\w-])[a-z][\w:-]*-\[[^\]\s]+\]/g,
    files: /\.(tsx?|jsx?|mdx?)$/,
  },
  {
    id: "arbitrary-property",
    message: "Arbitrary Tailwind property. Use a token-based utility instead.",
    pattern: /(?<=["'`\s])\[[a-z-]+:[^\]]+\]/g,
    files: /\.(tsx?|jsx?)$/,
  },
  {
    id: "hex-colour",
    message: "Hardcoded hex colour. Use a colour token.",
    pattern: /(?<![\w&])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b(?![\w-])/g,
  },
  {
    id: "colour-function",
    message: "Hardcoded colour function. Use a colour token.",
    pattern: /\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/g,
  },
  {
    id: "default-palette",
    message: "Tailwind default palette class. Only token colours exist.",
    pattern: new RegExp(
      `(?<![\\w-])(?:${COLOR_UTILS})-(?:(?:${DEFAULT_PALETTE})(?:-\\d{2,3})?|green-(?!(?:50|700|800)\\b)\\d{2,3})\\b`,
      "g",
    ),
    files: /\.(tsx?|jsx?)$/,
  },
  {
    id: "raw-px",
    message: "Raw pixel value in CSS. Use a token variable.",
    pattern: /(?<![\w-])\d*\.?\d+px\b/g,
    files: /\.css$/,
  },
  {
    id: "inline-style-colour",
    message: "Inline style colour. Use a Tailwind token class.",
    pattern: /style=\{\{[^}]*\b(?:color|background|backgroundColor|borderColor|fill|stroke)\s*:\s*["'`]/g,
    files: /\.(tsx|jsx)$/,
  },
  {
    id: "gradient-or-glass",
    message: "Gradients, gradient text and glassmorphism are banned (DESIGN.md).",
    pattern: /\b(?:bg-gradient-[\w-]+|bg-linear-[\w-]+|bg-radial[\w-]*|bg-conic[\w-]*|linear-gradient|radial-gradient|conic-gradient|bg-clip-text|backdrop-blur[\w-]*)\b/g,
  },
  {
    id: "banned-font",
    message: "Inter, Poppins and Montserrat are banned as brand fonts.",
    pattern: /\b(?:Inter|Poppins|Montserrat)\b/g,
  },
  {
    id: "banned-phrase",
    message: "Banned marketing phrase (DESIGN.md).",
    pattern: /\b(?:revolutioni[sz]e\w*|seamless\w*|unlock\w*|empower\w*|AI-powered|peace of mind, reimagined)\b/gi,
    files: /\.(tsx|jsx|mdx?)$/,
  },
];

export type Finding = { file: string; line: number; rule: string; message: string; match: string };

export function checkSource(file: string, source: string, rules: Rule[] = RULES): Finding[] {
  const findings: Finding[] = [];
  const lines = source.split(/\r?\n/);
  for (const rule of rules) {
    if (rule.files && !rule.files.test(file)) continue;
    lines.forEach((text, i) => {
      for (const m of text.matchAll(rule.pattern)) {
        findings.push({ file, line: i + 1, rule: rule.id, message: rule.message, match: m[0] });
      }
    });
  }
  return findings;
}

const SCANNED = /\.(tsx?|jsx?|css|mdx?)$/;
const IGNORED = [/[\\/]styles[\\/]tokens\.(css|ts)$/];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return walk(full);
    return SCANNED.test(name) && !IGNORED.some((re) => re.test(full)) ? [full] : [];
  });
}

const here = dirname(fileURLToPath(import.meta.url));

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(here, "..");
  const findings = walk(join(root, "src")).flatMap((f) =>
    checkSource(relative(root, f).replace(/\\/g, "/"), readFileSync(f, "utf8")),
  );
  if (findings.length) {
    for (const f of findings) console.error(`${f.file}:${f.line}  [${f.rule}] ${f.message}  -> ${f.match}`);
    console.error(`\nlint:design failed with ${findings.length} problem(s).`);
    process.exit(1);
  }
  console.log("lint:design passed: no arbitrary values, hardcoded colours or banned patterns.");
}
