import { describe, expect, it } from "vitest";
import { checkSource } from "../../scripts/check-design";

const rules = (file: string, src: string) => checkSource(file, src).map((f) => f.rule);

describe("lint:design", () => {
  it("flags arbitrary values", () => {
    expect(rules("a.tsx", `<div className="bg-[#fff] text-[17px]" />`)).toContain("arbitrary-value");
  });

  it("flags hardcoded colours", () => {
    expect(rules("a.tsx", `const c = "#1E2A78";`)).toContain("hex-colour");
    expect(rules("a.css", `a { color: rgb(0 0 0); }`)).toContain("colour-function");
  });

  it("flags palette and primitive colour classes, allows semantic ones", () => {
    for (const cls of ["bg-blue-500", "text-green-700", "bg-indigo-700", "text-madder-700", "bg-neutral-50", "text-white"]) {
      expect(rules("a.tsx", `<div className="${cls}" />`)).toContain("default-palette");
    }
    expect(
      rules("a.tsx", `<div className="bg-bg text-text text-text-muted border-border bg-primary text-accent bg-ok" />`),
    ).toEqual([]);
  });

  it("flags physical left/right classes and allows logical ones", () => {
    for (const cls of ["ml-2", "mr-4", "pl-6", "pr-2", "left-0", "right-4", "md:pl-4", "-left-1", "text-left", "border-l"]) {
      expect(rules("a.tsx", `<div className="${cls}" />`)).toContain("physical-direction");
    }
    expect(rules("a.tsx", `<div className="ms-2 me-4 ps-6 pe-2 start-0 end-4 text-start border-s" />`)).toEqual([]);
  });

  it("flags dark: variants, unapproved corners, shadows, italics and decorative animation", () => {
    expect(rules("a.tsx", `<p className="dark:bg-bg" />`)).toContain("dark-variant");
    expect(rules("a.tsx", `<p className="rounded-md" />`)).toContain("radius");
    for (const shadow of ["shadow-md", "text-shadow-md", "drop-shadow-md", "shadow-ledge-extra"]) {
      expect(rules("a.tsx", `<p className="${shadow}" />`)).toContain("shadow-or-blur");
    }
    expect(rules("a.tsx", `<h1 className="italic" />`)).toContain("italic");
    expect(rules("a.tsx", `<p className="animate-bounce" />`)).toContain("animation");
    expect(rules("a.tsx", `<p className="rounded-card shadow-ledge shadow-notification" />`)).toEqual([]);
  });

  it("flags inline style colours, gradients, banned fonts and phrases (also in messages)", () => {
    expect(rules("a.tsx", `<p style={{ color: "red" }} />`)).toContain("inline-style-colour");
    expect(rules("a.tsx", `<p className="bg-linear-to-r" />`)).toContain("gradient-or-glass");
    expect(rules("a.tsx", `const f = Fraunces({})`)).toContain("banned-font");
    expect(rules("a.tsx", `<p className="font-serif" />`)).toContain("banned-font");
    expect(rules("messages/en.json", `{"a": "Peace of mind for families"}`)).toContain("banned-phrase");
    expect(rules("messages/en.json", `{"a": "You've unlocked Yep Club!"}`)).not.toContain("banned-phrase");
    expect(rules("messages/en.json", `{"a": "You've unlocked new features!"}`)).toContain("banned-phrase");
    expect(rules("messages/en.json", `{"a": "Unlock your potential"}`)).toContain("banned-phrase");
    expect(rules("messages/en.json", `{"a": "Add 3 people and you unlock the Yep Club, full of strangers who are just a letter."}`)).not.toContain("banned-phrase");
  });

  it("only permits the Ghost Room glow on the Ghost Room screen", () => {
    const markup = '<button className="shadow-ghost-primary" />';
    expect(rules("src/components/club/GhostRoom.tsx", markup)).toEqual([]);
    expect(rules("src/app/page.tsx", markup)).toContain("shadow-or-blur");
  });

  it("flags raw pixels in CSS", () => {
    expect(rules("a.css", `a { margin: 13px; }`)).toContain("raw-px");
  });

  it("flags hardcoded JSX copy, but allows a translated label", () => {
    expect(rules("src/app/page.tsx", '<h1>Sample copy</h1>')).toContain("jsx-copy");
    expect(rules("src/components/Button.tsx", '<button aria-label="Sample copy" />')).toContain("jsx-copy");
    expect(rules("src/app/page.tsx", '<h1>{t("title")}</h1>')).toEqual([]);
  });

  it("allows anchors and token classes", () => {
    expect(rules("a.tsx", `<a href="#faq" className="p-6 rounded-none text-text h-control" />`)).toEqual([]);
  });
});
