import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Accordion } from "@/components/ui/Accordion";

const items = [
  { id: "a", question: "What languages?", answer: "Urdu and English at launch." },
  { id: "b", question: "Can I cancel?", answer: "Anytime, from your account." },
];

describe("Accordion", () => {
  it("starts closed with collapsed, inert panels", () => {
    render(<Accordion items={items} />);
    const button = screen.getByRole("button", { name: "What languages?" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    const panel = document.getElementById(button.getAttribute("aria-controls")!);
    expect(panel).toHaveAttribute("inert");
    expect(panel).toHaveAttribute("data-open", "false");
  });

  it("opens and closes an item when its question is clicked", async () => {
    render(<Accordion items={items} />);
    const button = screen.getByRole("button", { name: "What languages?" });
    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    const panel = screen.getByRole("region", { name: "What languages?" });
    expect(panel).not.toHaveAttribute("inert");
    expect(panel).toHaveTextContent("Urdu and English at launch.");
    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("items open independently and can be toggled with the keyboard", async () => {
    render(<Accordion items={items} defaultOpen={["a"]} />);
    const second = screen.getByRole("button", { name: "Can I cancel?" });
    second.focus();
    await userEvent.keyboard("{Enter}");
    expect(second).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "What languages?" })).toHaveAttribute("aria-expanded", "true");
  });

  it("puts each question in a heading", () => {
    render(<Accordion items={items} />);
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(2);
  });
});
