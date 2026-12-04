import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DeleteAccount } from "@/components/sections/DeleteAccount";
import { LoginForm, LoginNotices } from "@/components/sections/LoginForm";
import { ParentForm } from "@/components/sections/ParentForm";
import type { Parent } from "@/lib/dashboard/types";
import { en, renderWithIntl, ur } from "../intl";

const refresh = vi.fn();
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh, push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

describe("LoginForm", () => {
  it("puts Continue with Google above the email option", () => {
    renderWithIntl(<LoginForm action={vi.fn()} />);
    const google = screen.getByRole("link", { name: en.login.google });
    const email = screen.getByLabelText(en.login.email);
    expect(google).toHaveAttribute("href", "/auth/google");
    expect(google.compareDocumentPosition(email) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("flags an invalid email without calling the server", async () => {
    const action = vi.fn();
    renderWithIntl(<LoginForm action={action} />);
    await userEvent.type(screen.getByLabelText(en.login.email), "not-an-email");
    await userEvent.click(screen.getByRole("button", { name: en.login.submit }));
    expect(screen.getByLabelText(en.login.email)).toHaveAttribute("aria-invalid", "true");
    expect(action).not.toHaveBeenCalled();
  });

  it("shows 'check your inbox' after sending, and can start again", async () => {
    const action = vi.fn(async () => ({ status: "sent" as const, email: "ayesha@example.com" }));
    renderWithIntl(<LoginForm action={action} />);
    await userEvent.type(screen.getByLabelText(en.login.email), "ayesha@example.com");
    await userEvent.click(screen.getByRole("button", { name: en.login.submit }));
    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent(en.login.sent.title);
    expect(status).toHaveTextContent("ayesha@example.com");
    await userEvent.click(screen.getByRole("button", { name: en.login.sent.again }));
    expect(screen.getByLabelText(en.login.email)).toHaveValue("");
  });

  it("shows a send error from the server", async () => {
    const action = vi.fn(async () => ({ status: "error" as const, problem: "send" as const, email: "a@example.com" }));
    renderWithIntl(<LoginForm action={action} />);
    await userEvent.type(screen.getByLabelText(en.login.email), "a@example.com");
    await userEvent.click(screen.getByRole("button", { name: en.login.submit }));
    expect(await screen.findByRole("alert")).toHaveTextContent(en.login.errors.send);
  });

  it("shows the expired-link and account-deleted messages from the URL", () => {
    renderWithIntl(<LoginNotices urlError="link" deleted />);
    expect(screen.getByRole("alert")).toHaveTextContent(en.login.errors.link);
    expect(screen.getByRole("status")).toHaveTextContent(en.login.deleted);
  });

  it("is translated in Urdu", () => {
    renderWithIntl(<LoginForm action={vi.fn()} />, "ur");
    expect(screen.getByRole("link", { name: ur.login.google })).toBeInTheDocument();
  });
});

describe("DeleteAccount", () => {
  it("keeps the button disabled until the account email is typed", async () => {
    const action = vi.fn(async () => ({ status: "idle" as const }));
    renderWithIntl(<DeleteAccount email="ayesha@example.com" action={action} />);
    const button = screen.getByRole("button", { name: en.settings.delete.submit });
    const input = screen.getByLabelText(en.settings.delete.confirmLabel);
    expect(button).toBeDisabled();
    await userEvent.type(input, "ayesha@example.co");
    expect(button).toBeDisabled();
    await userEvent.type(input, "m");
    expect(button).toBeEnabled();
  });
});

describe("ParentForm", () => {
  const parent: Parent = {
    id: "p1",
    account_id: "a1",
    name: "Ammi",
    whatsapp_number: "+923001234567",
    language: "ur",
    timezone: "Asia/Karachi",
    checkin_time: "09:00",
    reminder_after_min: 120,
    alert_after_min: 240,
    backup_after_min: 300,
    active: true,
  };

  it("shows the timings with their defaults when editing", () => {
    renderWithIntl(<ParentForm parent={parent} submitLabel="Save" action={vi.fn()} />);
    expect(screen.getByLabelText(en.parentForm.reminder)).toHaveValue(120);
    expect(screen.getByLabelText(en.parentForm.alert)).toHaveValue(240);
    expect(screen.getByLabelText(en.parentForm.backup)).toHaveValue(300);
    expect(screen.getByRole("combobox", { name: en.parentForm.language })).toHaveValue("ur");
  });

  it("catches a backup alert that comes before the family alert, in the browser", async () => {
    const action = vi.fn();
    renderWithIntl(<ParentForm parent={parent} submitLabel="Save" action={action} />);
    const backup = screen.getByLabelText(en.parentForm.backup);
    fireEvent.change(backup, { target: { value: "200" } });
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(backup).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText(en.formErrors.alertBeforeBackup)).toBeInTheDocument();
    expect(action).not.toHaveBeenCalled();
  });

  it("shows Saved and refreshes the page after a successful save", async () => {
    refresh.mockClear();
    const action = vi.fn(async () => ({ status: "saved" as const, at: 1 }));
    renderWithIntl(<ParentForm parent={parent} submitLabel="Save" action={action} />);
    await act(async () => {
      await userEvent.click(screen.getByRole("button", { name: "Save" }));
    });
    expect(await screen.findByRole("status")).toHaveTextContent(en.parentForm.saved);
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("shows the plan limit message from the server", async () => {
    const action = vi.fn(async () => ({ status: "error" as const, problem: "limitParents" as const, max: 1, values: {} }));
    renderWithIntl(<ParentForm submitLabel="Add" action={action} />);
    await userEvent.type(screen.getByLabelText(en.parentForm.name), "Abbu");
    await userEvent.type(screen.getByLabelText(en.parentForm.whatsapp), "03001234567");
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Your plan covers one parent.");
  });
});
