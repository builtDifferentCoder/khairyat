import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildCss, fontStack, readTokens, resolveRef, semanticTokens } from "../../scripts/build-tokens";

describe("design tokens v2", () => {
  const tree = readTokens();
  const css = buildCss(tree);

  it("resolves semantic tokens to primitives", () => {
    expect(resolveRef("{primitive.indigo.700}")).toBe("var(--p-indigo-700)");
    expect(resolveRef("{primitive.neutral.d-surface}")).toBe("var(--p-neutral-d-surface)");
  });

  it("gives every semantic colour a light and a dark value", () => {
    const names = semanticTokens(tree).map((t) => t.name);
    for (const name of ["bg", "text", "text-muted", "border", "primary", "on-primary", "accent", "ok", "warn", "alert"]) {
      expect(names).toContain(name);
    }
    const light = css.slice(css.indexOf(':root,\n[data-theme="light"]'), css.indexOf('[data-theme="dark"] {'));
    const dark = css.slice(css.indexOf('[data-theme="dark"] {'), css.indexOf("@media (prefers-color-scheme: dark)"));
    for (const name of names) {
      expect(light).toContain(`--k-${name}:`);
      expect(dark).toContain(`--k-${name}:`);
    }
  });

  it("applies dark values for data-theme=system when the OS is dark", () => {
    expect(css).toMatch(/@media \(prefers-color-scheme: dark\) \{\s+:root\[data-theme="system"\]/);
  });

  it("dark mode background is indigo-black, not grey or pure black", () => {
    const bg = semanticTokens(tree).find((t) => t.name === "bg")!;
    expect(bg.dark).toBe("var(--p-indigo-900)");
    expect(css).toContain("--p-indigo-900: #0B1020;");
  });

  it("maps only semantic colours into Tailwind, after resetting the defaults", () => {
    const theme = css.slice(css.indexOf("@theme inline"));
    expect(theme.indexOf("--*: initial;")).toBeLessThan(theme.indexOf("--color-"));
    expect(theme).toContain("--color-primary: var(--k-primary);");
    expect(theme).not.toMatch(/--color-(indigo|madder|neutral|signal)/);
  });

  it("uses next/font variables for font families", () => {
    expect(fontStack("'Schibsted Grotesk', system-ui, sans-serif")).toBe(
      "var(--font-schibsted-grotesk), system-ui, sans-serif",
    );
  });

  it("the committed tokens.css is up to date", () => {
    const committed = readFileSync("src/styles/tokens.css", "utf8").replace(/\r\n/g, "\n");
    expect(committed).toBe(css);
  });
});
