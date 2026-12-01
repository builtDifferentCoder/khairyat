import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { ThemeMenu } from "@/components/ui/ThemeMenu";
import { applyTheme, parseTheme, THEME_SCRIPT } from "@/lib/theme";

const labels = { system: "System", light: "Light", dark: "Dark" };

afterEach(() => {
  document.documentElement.removeAttribute("data-theme");
  document.cookie = "theme=; max-age=0; path=/";
});

describe("theme helpers", () => {
  it("parses only known themes and falls back to system", () => {
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme("purple")).toBe("system");
    expect(parseTheme(undefined)).toBe("system");
  });

  it("applyTheme sets data-theme and remembers the choice in a cookie", () => {
    applyTheme("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.cookie).toContain("theme=dark");
  });

  it("the no-flash script applies the saved cookie, defaulting to system", () => {
    new Function(THEME_SCRIPT)();
    expect(document.documentElement.dataset.theme).toBe("system");
    document.cookie = "theme=light; path=/";
    new Function(THEME_SCRIPT)();
    expect(document.documentElement.dataset.theme).toBe("light");
  });
});

describe("ThemeMenu", () => {
  it("opens a labelled menu with System, Light and Dark, System checked by default", async () => {
    render(<ThemeMenu label="Appearance" optionLabels={labels} />);
    const button = screen.getByRole("button", { name: "Appearance" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(button);
    const menu = screen.getByRole("menu", { name: "Appearance" });
    expect(menu).toBeInTheDocument();
    expect(screen.getAllByRole("menuitemradio").map((i) => i.textContent)).toEqual(["System", "Light", "Dark"]);
    expect(screen.getByRole("menuitemradio", { name: "System" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("menuitemradio", { name: "System" })).toHaveFocus();
  });

  it("choosing Dark applies it, closes the menu and returns focus", async () => {
    render(<ThemeMenu label="Appearance" optionLabels={labels} />);
    await userEvent.click(screen.getByRole("button", { name: "Appearance" }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: "Dark" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Appearance" })).toHaveFocus();
  });

  it("works with the keyboard: arrows move, Enter selects, Escape closes", async () => {
    render(<ThemeMenu label="Appearance" optionLabels={labels} />);
    screen.getByRole("button", { name: "Appearance" }).focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitemradio", { name: "System" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    await userEvent.keyboard("{ArrowDown}{End}{Enter}");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });
});
