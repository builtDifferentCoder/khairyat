import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";

describe("FormField", () => {
  it("links the label to the control", () => {
    render(<FormField label="Your email">{(p) => <Input type="email" {...p} />}</FormField>);
    const input = screen.getByLabelText("Your email");
    expect(input).toHaveAttribute("type", "email");
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(input).not.toHaveAttribute("aria-describedby");
  });

  it("shows the error, marks the control invalid and describes it", () => {
    render(
      <FormField label="Your email" error="Please enter a valid email.">
        {(p) => <Input {...p} />}
      </FormField>,
    );
    const input = screen.getByLabelText("Your email");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Please enter a valid email.");
  });

  it("includes the hint in the description", () => {
    render(
      <FormField label="Your WhatsApp number" hint="Include your country code." error="Required.">
        {(p) => <Input {...p} />}
      </FormField>,
    );
    expect(screen.getByLabelText("Your WhatsApp number")).toHaveAccessibleDescription(
      "Include your country code. Required.",
    );
  });
});
