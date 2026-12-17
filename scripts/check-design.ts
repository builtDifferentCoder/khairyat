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
import ts from "typescript";

export type Rule = { id: string; message: string; pattern: RegExp; files?: RegExp };

// Tailwind defaults plus our primitives: components may only use semantic colours.
const DEFAULT_PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|emerald|teal|cyan|sky|blue|violet|purple|fuchsia|pink|rose|black|white|green|madder|neutral|signal|paper|marigold";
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
    message: "Palette or primitive colour class. Use semantic tokens (bg-bg, text-text, bg-primary...).",
    pattern: new RegExp(
      `(?<![\\w-])(?:${COLOR_UTILS})-(?:(?:${DEFAULT_PALETTE})(?:-[\\w-]+)?|indigo-\\d+|ink-\\d+)(?![\\w-])`,
      "g",
    ),
    files: /\.(tsx?|jsx?)$/,
  },
  {
    id: "physical-direction",
    message: "Physical left/right class. Use logical properties (ms-/me-/ps-/pe-/start-/end-/text-start) so RTL works.",
    pattern:
      /(?<![\w-])(?:[a-z0-9]+:)*-?(?:ml|mr|pl|pr|left|right|border-l|border-r|rounded-l|rounded-r|rounded-tl|rounded-tr|rounded-bl|rounded-br)-[\w./]+|(?<![\w-])(?:[a-z0-9]+:)*(?:text-left|text-right|border-l|border-r|float-left|float-right)(?![\w-])/g,
    files: /\.(tsx?|jsx?)$/,
  },
  {
    id: "dark-variant",
    message: "dark: variant. The dark theme comes only from token swaps (CLAUDE.md design rule 2).",
    pattern: /(?<![\w-])dark:[\w-]+/g,
    files: /\.(tsx?|jsx?)$/,
  },
  {
    id: "radius",
    message: "Use a Good Morning radius token.",
    pattern: /(?<![\w-])rounded(?:-(?!(?:(?:ss|se|es|ee|s|e|t|b)-)?(?:none|tail|tile|input|control|button|badge|notification|card|block|band|full)(?![\w-]))[\w-]+)?(?![\w-])|\bborder(?:-radius|-\w+-radius)\s*:(?!\s*var\(--radius-)[^;}]+|\bborderRadius\s*:(?!\s*radius\.)/g,
  },
  {
    id: "shadow-or-blur",
    message: "Use the approved ledge, notification, or Ghost Room shadow token.",
    pattern: /(?<![\w-])(?:shadow(?!-(?:ledge|notification)(?![\w-]))|text-shadow|drop-shadow|blur|backdrop-blur)(?:-[\w-]+)?(?![\w-])|\b(?:box-shadow|text-shadow|boxShadow|textShadow)\s*:|\bblur\(/g,
  },
  {
    id: "italic",
    message: "Italic headlines are banned.",
    pattern: /(?<![\w-])(?:[a-z0-9]+:)*italic(?![\w-])/g,
    files: /\.(tsx?|jsx?)$/,
  },
  {
    id: "animation",
    message: "No decorative animation. Use only interaction transitions.",
    pattern: /(?<![\w-])(?:[a-z0-9]+:)*animate-[\w-]+/g,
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
    message: "Use Nunito, Nunito Sans and the locale script font.",
    pattern: /\b(?:Anton|Public[_ ]Sans|IBM[_ ]Plex[_ ]Mono|Schibsted_Grotesk|Schibsted Grotesk|Inter|Poppins|Montserrat|Fraunces|Playfair)\b|(?<![\w-])font-serif(?![\w-])/g,
  },
  {
    id: "banned-phrase",
    message: "Banned marketing phrase (DESIGN.md).",
    // CLUB.md section 1 explicitly uses “unlock” for Club eligibility.
    pattern: /\b(?:revolutioni[sz]e\w*|seamless\w*|unlock(?!ed Yep Club!| the Yep Club, full of strangers who are just a letter\.)\w*|empower\w*|reimagined|AI-powered|peace of mind)\b/gi,
    files: /\.(tsx|jsx|mdx?|json)$/,
  },
  {
    id: "emoji",
    message: "Use a Lucide icon or a plain text mark.",
    pattern: /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/gu,
  },
  {
    id: "mixed-language",
    message: "Keep English copy in English.",
    pattern: /\p{Script=Arabic}|\b(?:Ammi|Abbu|Assalam|chai)\b/giu,
    files: /^messages\/en\.json$/,
  },
];

export type Finding = { file: string; line: number; rule: string; message: string; match: string };

const COPY_ATTRIBUTES = new Set(["alt", "aria-label", "error", "heading", "hint", "label", "placeholder", "title"]);

function checkJsxCopy(file: string, source: string): Finding[] {
  if (!/^src\/(?:app|components)\/.*\.(?:tsx|jsx)$/.test(file)) return [];
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const findings: Finding[] = [];

  function inspect(node: ts.Node) {
    const value = ts.isJsxText(node) ? node.text
      : ts.isJsxAttribute(node) && COPY_ATTRIBUTES.has(node.name.getText(tree)) && node.initializer && ts.isStringLiteral(node.initializer)
        ? node.initializer.text
        : ts.isJsxExpression(node) && node.expression && ts.isStringLiteral(node.expression) && !ts.isJsxAttribute(node.parent)
          ? node.expression.text
          : "";
    const match = value.trim();
    if (/\p{L}/u.test(match) && !/^(?:Khairyat|KHAIRYAT|خیریت)$/.test(match)) {
      findings.push({
        file, line: tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1,
        rule: "jsx-copy", message: "Put user-facing copy in the locale messages.", match,
      });
    }
    ts.forEachChild(node, inspect);
  }

  inspect(tree);
  return findings;
}

export function checkSource(file: string, source: string, rules: Rule[] = RULES): Finding[] {
  const findings = checkJsxCopy(file, source);
  const lines = source.split(/\r?\n/);
  for (const rule of rules) {
    if (rule.files && !rule.files.test(file)) continue;
    lines.forEach((text, i) => {
      // Comments describe code; only code is checked.
      if (/^\s*(?:\/\/|\/\*|\*|\{\/\*)/.test(text)) return;
      for (const m of text.matchAll(rule.pattern)) {
        if (rule.id === "shadow-or-blur" && m[0] === "shadow-ghost-primary" && file === "src/components/club/GhostRoom.tsx") continue;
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
  // Copy lives in messages/*.json, so banned phrases are checked there too.
  const messages = readdirSync(join(root, "messages")).map((f) => join(root, "messages", f));
  const findings = [...walk(join(root, "src")), ...messages].flatMap((f) =>
    checkSource(relative(root, f).replace(/\\/g, "/"), readFileSync(f, "utf8")),
  );
  if (findings.length) {
    for (const f of findings) console.error(`${f.file}:${f.line}  [${f.rule}] ${f.message}  -> ${f.match}`);
    console.error(`\nlint:design failed with ${findings.length} problem(s).`);
    process.exit(1);
  }
  console.log("lint:design passed: no arbitrary values, hardcoded colours or banned patterns.");
}
