import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { PricingTable } from "@/components/sections/PricingTable";
import { renderWithIntl } from "../intl";

describe("PricingTable", () => {
  it("shows USD prices when the default is USD", () => {
    renderWithIntl(<PricingTable initialCurrency="usd" />);
    expect(screen.getByRole("radio", { name: "USD" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByTestId("basic-monthly")).toHaveTextContent("$5.99");
    expect(screen.getByTestId("family-yearly")).toHaveTextContent("$99");
  });

  it("shows PKR prices when the default is PKR", () => {
    renderWithIntl(<PricingTable initialCurrency="pkr" />);
    expect(screen.getByRole("radio", { name: "PKR" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByTestId("basic-monthly")).toHaveTextContent("Rs 499");
    expect(screen.getByTestId("family-monthly")).toHaveTextContent("Rs 899");
  });

  it("switches currency with the toggle, without a reload", async () => {
    renderWithIntl(<PricingTable initialCurrency="usd" />);
    await userEvent.click(screen.getByRole("radio", { name: "PKR" }));
    expect(screen.getByTestId("basic-yearly")).toHaveTextContent("Rs 4,999");
    await userEvent.click(screen.getByRole("radio", { name: "USD" }));
    expect(screen.getByTestId("basic-yearly")).toHaveTextContent("$59");
  });

  it("shows the plan coverage and yearly saving on each card", () => {
    renderWithIntl(<PricingTable initialCurrency="usd" />);
    const basic = screen.getByRole("heading", { name: "Basic" }).parentElement!;
    const family = screen.getByRole("heading", { name: "Family" }).parentElement!;
    expect(within(basic).getByText("1 parent · 2 alert contacts")).toBeVisible();
    expect(within(basic).getByText("Daily WhatsApp check-in")).toBeVisible();
    expect(within(family).getByText("2 parents · 5 alert contacts")).toBeVisible();
    expect(within(family).getByText("Weekly summary for siblings")).toBeVisible();
    expect(within(family).getByText("Voice-note check-ins (coming soon)")).toBeVisible();
    expect(within(family).getByText("/year (2 months free)")).toBeVisible();
  });

  it("each plan has a waitlist button that names the plan", () => {
    renderWithIntl(<PricingTable initialCurrency="usd" />);
    expect(screen.getByRole("link", { name: "Join the waitlist for Basic" })).toHaveAttribute("href", "#waitlist");
    expect(screen.getByRole("link", { name: "Join the waitlist for Family" })).toHaveAttribute("href", "#waitlist");
  });
});
