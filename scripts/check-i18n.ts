/**
 * `npm run i18n:check`: every enabled locale must have exactly the keys in
 * messages/en.json (no missing, no extra), with the same {placeholders} and <tags>.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ENABLED_LOCALES } from "../src/i18n/locales";

type Messages = { [key: string]: string | Messages };

export function flattenKeys(obj: Messages, prefix = ""): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out[path] = value;
    else Object.assign(out, flattenKeys(value, path));
  }
  return out;
}

/** {placeholders} and <tags> a translation must keep. */
export function tokensIn(text: string): string[] {
  return [...text.matchAll(/\{\w+\}|<\/?\w+>/g)].map((m) => m[0]).sort();
}

export type Problem = { locale: string; key: string; issue: "missing" | "extra" | "placeholders" | "empty" };

export function compare(locale: string, source: Messages, target: Messages): Problem[] {
  const src = flattenKeys(source);
  const tgt = flattenKeys(target);
  const problems: Problem[] = [];
  for (const key of Object.keys(src)) {
    if (!(key in tgt)) problems.push({ locale, key, issue: "missing" });
    else if (tgt[key].trim() === "") problems.push({ locale, key, issue: "empty" });
    else if (tokensIn(src[key]).join() !== tokensIn(tgt[key]).join()) problems.push({ locale, key, issue: "placeholders" });
  }
  for (const key of Object.keys(tgt)) if (!(key in src)) problems.push({ locale, key, issue: "extra" });
  return problems;
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const load = (code: string) => JSON.parse(readFileSync(resolve(root, `messages/${code}.json`), "utf8")) as Messages;

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const en = load("en");
  const problems: Problem[] = [];
  for (const { code } of ENABLED_LOCALES) {
    if (code === "en") continue;
    if (!existsSync(resolve(root, `messages/${code}.json`))) {
      console.error(`messages/${code}.json is missing, but "${code}" is enabled in src/i18n/locales.ts`);
      process.exit(1);
    }
    problems.push(...compare(code, en, load(code)));
  }
  if (problems.length) {
    for (const p of problems) console.error(`messages/${p.locale}.json  ${p.issue.padEnd(12)} ${p.key}`);
    console.error(`\ni18n:check failed with ${problems.length} problem(s).`);
    process.exit(1);
  }
  const count = Object.keys(flattenKeys(en)).length;
  console.log(`i18n:check passed: ${ENABLED_LOCALES.map((l) => l.code).join(", ")} all have the same ${count} keys.`);
}
