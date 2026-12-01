import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { en, renderWithIntl, ur } from "../intl";

vi.mock("@/app/actions/waitlist", () => ({ joinWaitlist: vi.fn() }));

const { WaitlistForm } = await import("@/components/sections/WaitlistForm");

async function fillValid() {
  await userEvent.type(screen.getByLabelText("Your name"), "Ayesha Khan");
  await userEvent.type(screen.getByLabelText("Email"), "ayesha@example.com");
  await userEvent.type(screen.getByLabelText("Your WhatsApp number"), "+971501234567");
  await userEvent.selectOptions(screen.getByLabelText("Where you live"), "UAE");
  await userEvent.type(screen.getByLabelText("Your parent's city"), "Lahore");
}

describe("WaitlistForm", () => {
  it("uses the v2 labels and heading from content.md", () => {
    renderWithIntl(<WaitlistForm action={vi.fn()} />);
    expect(screen.getByRole("heading", { level: 2, name: "Be first when we open." })).toBeInTheDocument();
    for (const label of ["Your name", "Email", "Your WhatsApp number", "Where you live", "Your parent's city"]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
  });

  it("shows translated field errors and does not submit when fields are empty", async () => {
    const action = vi.fn();
    renderWithIntl(<WaitlistForm action={action} />);
    await userEvent.click(screen.getByRole("button", { name: "Join the waitlist" }));
    expect(screen.getByLabelText("Your name")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Your name")).toHaveAccessibleDescription(en.waitlist.errors.name);
    expect(screen.getByLabelText("Your name")).toHaveFocus();
    expect(action).not.toHaveBeenCalled();
  });

  it("shows the success message after a successful submit", async () => {
    const action = vi.fn().mockResolvedValue({ status: "success" });
    renderWithIntl(<WaitlistForm action={action} />);
    await fillValid();
    await userEvent.click(screen.getByRole("button", { name: "Join the waitlist" }));
    expect(await screen.findByRole("status")).toHaveTextContent(en.waitlist.success);
    expect(action).toHaveBeenCalledOnce();
  });

  it("keeps what was typed and shows the error message when the server can't save", async () => {
    const action = vi.fn(async (_s: unknown, fd: FormData) => ({
      status: "error" as const,
      values: Object.fromEntries(fd) as Record<string, string>,
    }));
    renderWithIntl(<WaitlistForm action={action} />);
    await fillValid();
    await userEvent.click(screen.getByRole("button", { name: "Join the waitlist" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(en.waitlist.error);
    expect(screen.getByLabelText("Your name")).toHaveValue("Ayesha Khan");
    expect(screen.getByLabelText("Where you live")).toHaveValue("UAE");
  });

  it("shows the friendly duplicate message", async () => {
    const action = vi.fn(async (_s: unknown, fd: FormData) => ({
      status: "duplicate" as const,
      values: Object.fromEntries(fd) as Record<string, string>,
    }));
    renderWithIntl(<WaitlistForm action={action} />);
    await fillValid();
    await userEvent.click(screen.getByRole("button", { name: "Join the waitlist" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(en.waitlist.duplicate);
  });

  it("renders in Urdu with translated labels and country names, storing English values", () => {
    renderWithIntl(<WaitlistForm action={vi.fn()} />, "ur");
    expect(screen.getByLabelText(ur.waitlist.fields.name)).toBeInTheDocument();
    const country = screen.getByLabelText(ur.waitlist.fields.country);
    expect(screen.getByRole("option", { name: ur.waitlist.countries.Pakistan })).toHaveValue("Pakistan");
    expect(country).toBeInTheDocument();
  });

  it("has a hidden honeypot field that people can't tab to", () => {
    renderWithIntl(<WaitlistForm action={vi.fn()} />);
    const trap = document.querySelector('input[name="company"]');
    expect(trap).toHaveAttribute("tabindex", "-1");
    expect(trap?.closest('[aria-hidden="true"]')).not.toBeNull();
  });
});
