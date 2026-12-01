import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { PricingPlans } from "@/components/sections/PricingPlans";

describe("PricingPlans", () => {
  it("shows USD prices when the default is USD", () => {
    render(<PricingPlans initialCurrency="usd" />);
    expect(screen.getByRole("radio", { name: "Outside Pakistan (USD)" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByTestId("basic-monthly")).toHaveTextContent("$5.99 / month");
    expect(screen.getByTestId("family-yearly")).toHaveTextContent("$99 / year (2 months free)");
  });

  it("shows PKR prices when the default is PKR", () => {
    render(<PricingPlans initialCurrency="pkr" />);
    expect(screen.getByRole("radio", { name: "Pakistan (PKR)" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByTestId("basic-monthly")).toHaveTextContent("Rs 499 / month");
    expect(screen.getByTestId("family-monthly")).toHaveTextContent("Rs 899 / month");
  });

  it("switches currency with the toggle", async () => {
    render(<PricingPlans initialCurrency="usd" />);
    await userEvent.click(screen.getByRole("radio", { name: "Pakistan (PKR)" }));
    expect(screen.getByTestId("basic-yearly")).toHaveTextContent("Rs 4,999 / year (2 months free)");
    await userEvent.click(screen.getByRole("radio", { name: "Outside Pakistan (USD)" }));
    expect(screen.getByTestId("basic-yearly")).toHaveTextContent("$59 / year (2 months free)");
  });
});
