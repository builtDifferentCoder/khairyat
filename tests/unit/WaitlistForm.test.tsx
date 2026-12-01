import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/actions/waitlist", () => ({ joinWaitlist: vi.fn() }));

const { WaitlistForm } = await import("@/components/sections/WaitlistForm");
const { SUCCESS_MESSAGE, TRY_AGAIN_MESSAGE } = await import("@/lib/waitlist-schema");

async function fillValid() {
  await userEvent.type(screen.getByLabelText("Your name"), "Ayesha Khan");
  await userEvent.type(screen.getByLabelText("Your email"), "ayesha@example.com");
  await userEvent.type(screen.getByLabelText("Your WhatsApp number"), "+971501234567");
  await userEvent.selectOptions(screen.getByLabelText("Where do you live?"), "UAE");
  await userEvent.type(screen.getByLabelText("Where does your parent live?"), "Lahore");
}

describe("WaitlistForm", () => {
  it("shows field errors and does not submit when fields are empty", async () => {
    const action = vi.fn();
    render(<WaitlistForm action={action} />);
    await userEvent.click(screen.getByRole("button", { name: "Join the waitlist" }));
    expect(screen.getByLabelText("Your name")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Your name")).toHaveFocus();
    expect(action).not.toHaveBeenCalled();
  });

  it("shows the success message from content.md after a successful submit", async () => {
    const action = vi.fn().mockResolvedValue({ status: "success" });
    render(<WaitlistForm action={action} />);
    await fillValid();
    await userEvent.click(screen.getByRole("button", { name: "Join the waitlist" }));
    expect(await screen.findByRole("status")).toHaveTextContent(SUCCESS_MESSAGE);
    expect(action).toHaveBeenCalledOnce();
  });

  it("keeps what was typed and shows the message when the server can't save", async () => {
    const action = vi.fn(async (_s: unknown, fd: FormData) => ({
      status: "error" as const,
      message: TRY_AGAIN_MESSAGE,
      values: Object.fromEntries(fd) as Record<string, string>,
    }));
    render(<WaitlistForm action={action} />);
    await fillValid();
    await userEvent.click(screen.getByRole("button", { name: "Join the waitlist" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(TRY_AGAIN_MESSAGE);
    expect(screen.getByLabelText("Your name")).toHaveValue("Ayesha Khan");
    expect(screen.getByLabelText("Where do you live?")).toHaveValue("UAE");
  });

  it("has a hidden honeypot field that people can't tab to", () => {
    render(<WaitlistForm action={vi.fn()} />);
    const trap = document.querySelector('input[name="company"]');
    expect(trap).toHaveAttribute("tabindex", "-1");
    expect(trap?.closest('[aria-hidden="true"]')).not.toBeNull();
  });
});
