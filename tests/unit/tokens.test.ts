import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildCss, flattenTokens, fontStack, readTokens, themeVar } from "../../scripts/build-tokens";

describe("design tokens", () => {
  const tree = readTokens();

  it("maps every token to a Tailwind theme variable", () => {
    const css = buildCss(tree);
    for (const token of flattenTokens(tree)) {
      expect(css).toContain(`${themeVar(token.path)}:`);
    }
  });

  it("resets the default Tailwind theme before mapping tokens", () => {
    const css = buildCss(tree);
    expect(css.indexOf("--*: initial;")).toBeLessThan(css.indexOf("--color-"));
  });

  it("uses next/font variables for font families", () => {
    expect(fontStack("'Hanken Grotesk', system-ui, sans-serif")).toBe(
      "var(--font-hanken-grotesk), system-ui, sans-serif",
    );
  });

  it("the committed tokens.css is up to date", () => {
    const committed = readFileSync("src/styles/tokens.css", "utf8").replace(/\r\n/g, "\n");
    expect(committed).toBe(buildCss(tree));
  });
});
