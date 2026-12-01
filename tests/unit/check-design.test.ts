import { describe, expect, it } from "vitest";
import { checkSource } from "../../scripts/check-design";

const rules = (file: string, src: string) => checkSource(file, src).map((f) => f.rule);

describe("lint:design", () => {
  it("flags arbitrary values", () => {
    expect(rules("a.tsx", `<div className="bg-[#fff] text-[17px]" />`)).toContain("arbitrary-value");
  });

  it("flags hardcoded colours", () => {
    expect(rules("a.tsx", `const c = "#1F5A45";`)).toContain("hex-colour");
    expect(rules("a.css", `a { color: rgb(0 0 0); }`)).toContain("colour-function");
  });

  it("flags the default Tailwind palette but allows our green tokens", () => {
    expect(rules("a.tsx", `<div className="bg-blue-500" />`)).toContain("default-palette");
    expect(rules("a.tsx", `<div className="text-green-500" />`)).toContain("default-palette");
    expect(rules("a.tsx", `<div className="bg-green-700 hover:bg-green-800 bg-green-50" />`)).toEqual([]);
  });

  it("flags inline style colours, gradients and banned fonts and phrases", () => {
    expect(rules("a.tsx", `<p style={{ color: "red" }} />`)).toContain("inline-style-colour");
    expect(rules("a.tsx", `<p className="bg-linear-to-r" />`)).toContain("gradient-or-glass");
    expect(rules("a.tsx", `const f = Inter({})`)).toContain("banned-font");
    expect(rules("a.tsx", `<p>Seamless care</p>`)).toContain("banned-phrase");
  });

  it("flags raw pixels in CSS", () => {
    expect(rules("a.css", `a { margin: 13px; }`)).toContain("raw-px");
  });

  it("allows anchors and token classes", () => {
    expect(rules("a.tsx", `<a href="#faq" className="p-6 rounded-md text-ink-900" />`)).toEqual([]);
  });
});
