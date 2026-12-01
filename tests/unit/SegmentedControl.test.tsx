import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { SegmentedControl } from "@/components/ui/SegmentedControl";

const options = [
  { value: "pkr", label: "Pakistan (PKR)" },
  { value: "usd", label: "Outside Pakistan (USD)" },
] as const;

function Harness({ onChange }: { onChange?: (v: string) => void }) {
  const [value, setValue] = useState<"pkr" | "usd">("pkr");
  return (
    <SegmentedControl
      label="Currency"
      options={options}
      value={value}
      onChange={(v) => {
        setValue(v);
        onChange?.(v);
      }}
    />
  );
}

describe("SegmentedControl", () => {
  it("renders a labelled radio group with the selected option checked", () => {
    render(<Harness />);
    expect(screen.getByRole("radiogroup", { name: "Currency" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Pakistan (PKR)" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Outside Pakistan (USD)" })).toHaveAttribute("aria-checked", "false");
  });

  it("selects an option on click", async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.click(screen.getByRole("radio", { name: "Outside Pakistan (USD)" }));
    expect(onChange).toHaveBeenCalledWith("usd");
    expect(screen.getByRole("radio", { name: "Outside Pakistan (USD)" })).toHaveAttribute("aria-checked", "true");
  });

  it("moves selection and focus with arrow keys and wraps around", async () => {
    render(<Harness />);
    const pkr = screen.getByRole("radio", { name: "Pakistan (PKR)" });
    const usd = screen.getByRole("radio", { name: "Outside Pakistan (USD)" });
    pkr.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(usd).toHaveFocus();
    expect(usd).toHaveAttribute("aria-checked", "true");
    await userEvent.keyboard("{ArrowRight}");
    expect(pkr).toHaveFocus();
    expect(pkr).toHaveAttribute("aria-checked", "true");
    await userEvent.keyboard("{End}");
    expect(usd).toHaveAttribute("aria-checked", "true");
  });

  it("only the selected option is in the tab order", () => {
    render(<Harness />);
    expect(screen.getByRole("radio", { name: "Pakistan (PKR)" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("radio", { name: "Outside Pakistan (USD)" })).toHaveAttribute("tabindex", "-1");
  });
});
