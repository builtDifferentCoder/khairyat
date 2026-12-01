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

  it("is a real comparison table: Basic | Family columns and labelled rows", () => {
    renderWithIntl(<PricingTable initialCurrency="usd" />);
    const table = screen.getByRole("table");
    expect(within(table).getByRole("columnheader", { name: "Basic" })).toBeInTheDocument();
    expect(within(table).getByRole("columnheader", { name: "Family" })).toBeInTheDocument();
    for (const row of ["Monthly", "Yearly (2 months free)", "Parents covered", "Alert contacts", "Voice-note check-ins"]) {
      expect(within(table).getByRole("rowheader", { name: row })).toBeInTheDocument();
    }
  });

  it("says included / not included in words, not just icons", () => {
    renderWithIntl(<PricingTable initialCurrency="usd" />);
    const weekly = screen.getByRole("rowheader", { name: "Weekly summary for siblings" }).closest("tr")!;
    const [basic, family] = within(weekly).getAllByRole("cell");
    expect(basic).toHaveTextContent("Not included");
    expect(family).toHaveTextContent("Included");
    const voice = screen.getByRole("rowheader", { name: "Voice-note check-ins" }).closest("tr")!;
    expect(voice).toHaveTextContent("(coming soon)");
  });

  it("each plan has a waitlist button that names the plan", () => {
    renderWithIntl(<PricingTable initialCurrency="usd" />);
    expect(screen.getByRole("link", { name: "Join the waitlist for Basic" })).toHaveAttribute("href", "#waitlist");
    expect(screen.getByRole("link", { name: "Join the waitlist for Family" })).toHaveAttribute("href", "#waitlist");
  });
});
