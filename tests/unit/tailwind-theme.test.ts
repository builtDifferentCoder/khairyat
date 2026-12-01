import { compile } from "@tailwindcss/node";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("Tailwind theme", () => {
  it("generates token utilities but no default palette (bg-blue-500 does not exist)", async () => {
    const base = resolve("src/app");
    const compiler = await compile(readFileSync(resolve(base, "globals.css"), "utf8"), {
      base,
      onDependency: () => {},
    });
    const css = compiler.build(["bg-blue-500", "text-gray-700", "rounded-xl", "bg-green-700", "p-6", "rounded-md"]);
    expect(css).not.toContain(".bg-blue-500");
    expect(css).not.toContain(".text-gray-700");
    expect(css).not.toContain(".rounded-xl");
    expect(css).toContain(".bg-green-700");
    expect(css).toContain(".p-6");
    expect(css).toContain(".rounded-md");
  });
});
