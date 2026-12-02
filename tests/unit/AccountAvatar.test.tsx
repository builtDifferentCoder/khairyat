import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AccountAvatar } from "@/components/ui/AccountAvatar";

describe("AccountAvatar", () => {
  it("shows the initial when there is no photo", () => {
    render(<AccountAvatar name="Ayesha" />);
    expect(screen.getByText("A")).toBeVisible();
  });

  it("only displays a photo that loads", () => {
    const { container } = render(<AccountAvatar name="Ayesha" photo="https://example.com/avatar.png" />);
    const image = container.querySelector("img")!;

    expect(image).toHaveClass("opacity-0");
    fireEvent.load(image);
    expect(image).not.toHaveClass("opacity-0");
    fireEvent.error(image);
    expect(image).toHaveClass("opacity-0");
    expect(screen.getByText("A")).toBeVisible();
  });
});
