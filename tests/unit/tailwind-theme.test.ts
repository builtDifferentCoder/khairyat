import { compile } from "@tailwindcss/node";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("Tailwind theme", () => {
  it("generates semantic utilities only: no default palette, no primitives", async () => {
    const base = resolve("src/app");
    const compiler = await compile(readFileSync(resolve(base, "globals.css"), "utf8"), {
      base,
      onDependency: () => {},
    });
    const css = compiler.build([
      "bg-blue-500",
      "text-gray-700",
      "bg-indigo-700",
      "rounded-xl",
      "shadow-lg",
      "bg-primary",
      "text-text-muted",
      "border-border",
      "p-6",
      "rounded-md",
      "h-control",
    ]);
    for (const banned of [".bg-blue-500", ".text-gray-700", ".bg-indigo-700", ".rounded-xl", ".shadow-lg"]) {
      expect(css).not.toContain(banned);
    }
    for (const ok of [".bg-primary", ".text-text-muted", ".border-border", ".p-6", ".rounded-md", ".h-control"]) {
      expect(css).toContain(ok);
    }
    expect(css).toContain("var(--k-primary)");
  });
});
