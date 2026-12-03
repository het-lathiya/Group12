/** RUN-147: profile rules (display name, ISO country) and the password change or reset form. */
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Profile from "@/app/(app)/profile/page";
import { ToastProvider } from "@/components/fx";
import { AuthGate } from "@/components/shell";
import { apiMock, resetApi } from "../helpers/api-mock";
import { auth, session } from "../helpers/auth";

vi.mock("@/lib/api", async (original) => ({ ...await original<typeof import("@/lib/api")>(), api: (await import("../helpers/api-mock")).apiMock }));
beforeEach(() => { resetApi(); auth.getSession.mockResolvedValue({ data: { session } }); });

const view = async () => {
  render(<ToastProvider><AuthGate><Profile /></AuthGate></ToastProvider>);
  await screen.findByLabelText("Display name");
};
const details = () => screen.getByRole("form", { name: "Details" });
const passwordForm = () => screen.getByRole("form", { name: "Password" });

describe("profile details", () => {
  it.each(["12345", "<b>x</b>"])("rejects the display name %j without saving", async (name) => {
    await view();
    fireEvent.change(screen.getByLabelText("Display name"), { target: { value: name } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save changes" })));
    expect(within(details()).getByRole("alert")).toHaveTextContent("Display name must contain letters (1 to 60 characters).");
    expect(apiMock.updateMe).not.toHaveBeenCalled();
  });
  it("rejects a country code that is not assigned, such as ZZ", async () => {
    await view();
    const country = screen.getByLabelText("Home country (2 letters)");
    fireEvent.change(country, { target: { value: "ZZ" } }); fireEvent.blur(country);
    expect(await screen.findByText("Enter a valid two-letter country code, such as IN.")).toBeVisible();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save changes" })));
    expect(apiMock.updateMe).not.toHaveBeenCalled();
  });
});

describe("password change and reset completion", () => {
  const typePasswords = (pw: string, confirm = pw) => {
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: pw } });
    fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: confirm } });
  };
  it("shows the live checklist and blocks a password without a symbol", async () => {
    await view();
    typePasswords("Abcdefg1");
    const items = within(screen.getByRole("list", { name: "Password requirements" })).getAllByRole("listitem");
    expect(items.map((li) => li.dataset.met)).toEqual(["true", "true", "true", "false"]);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Update password" })));
    expect(within(passwordForm()).getByRole("alert")).toHaveTextContent("Use 8 to 72 characters with an uppercase letter, a lowercase letter, a digit and a symbol.");
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
  it("blocks a password that contains the email's local part", async () => {
    await view();
    typePasswords("Traveller!9");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Update password" })));
    expect(within(passwordForm()).getByRole("alert")).toHaveTextContent("Password must not contain your email.");
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
  it("keeps the mismatch message", async () => {
    await view();
    typePasswords("Abcdef!1", "Abcdef!2");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Update password" })));
    expect(within(passwordForm()).getByRole("alert")).toHaveTextContent("Passwords do not match.");
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
  it("saves a valid password and shows Supabase's message when it rejects one as weak", async () => {
    await view();
    typePasswords("Abcdef!1");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Update password" })));
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "Abcdef!1" });
    auth.updateUser.mockResolvedValue({ error: new Error("Password is known to be weak and easy to guess, please choose a different one.") });
    typePasswords("Abcdef!1");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Update password" })));
    expect(within(passwordForm()).getByRole("alert")).toHaveTextContent("Password is known to be weak");
  });
});
