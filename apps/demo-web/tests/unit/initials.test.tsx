import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Profile from "@/app/(app)/profile/page";
import { ToastProvider } from "@/components/fx";
import { AuthGate } from "@/components/shell";
import { displayName, initials } from "@/lib/initials";
import { apiMock, resetApi } from "../helpers/api-mock";
import { auth, session } from "../helpers/auth";
import * as fixture from "../helpers/fixtures";

vi.mock("@/lib/api", async (original) => ({ ...await original<typeof import("@/lib/api")>(), api: (await import("../helpers/api-mock")).apiMock }));
beforeEach(resetApi);

describe("initials", () => {
  it.each([
    ["Test Traveller", "t@example.test", "TT"],
    ["  asha   rao kumar ", null, "AR"],
    ["Nidhi", "n@example.test", "N"],
    ["", "traveller@example.test", "TR"],
    [null, " x@example.test", "X"],
    [undefined, undefined, "?"],
  ])("gives %j with email %j the initials %s", (name, email, expected) => {
    expect(initials(name, email)).toBe(expected);
  });
});

describe("displayName", () => {
  it("prefers the saved name, then display_name, full_name and name (Google)", () => {
    expect(displayName("Saved Name", { display_name: "Meta" })).toBe("Saved Name");
    expect(displayName(null, { display_name: " Sign Up ", full_name: "Google Full" })).toBe("Sign Up");
    expect(displayName("", { full_name: "Google Full", name: "Google" })).toBe("Google Full");
    expect(displayName(undefined, { name: "Google Name" })).toBe("Google Name");
    expect(displayName(null, { name: 42 })).toBe("");
    expect(displayName(null, undefined)).toBe("");
  });
});

describe("header and profile avatars", () => {
  const avatar = () => screen.getByText((_, el) => el?.tagName === "SPAN" && el.getAttribute("aria-hidden") === "true" && /^[A-Z?]{1,2}$/.test(el.textContent ?? "") && el.className.includes("h-16"));
  const view = () => render(<ToastProvider><AuthGate><Profile /></AuthGate></ToastProvider>);

  it("show the same initials and both change after the name is saved", async () => {
    auth.getSession.mockResolvedValue({ data: { session } });
    view();
    expect(await screen.findByRole("button", { name: "Account menu TT" })).toBeVisible();
    await screen.findByRole("heading", { name: "Profile" });
    expect(avatar()).toHaveTextContent("TT");
    apiMock.updateMe.mockResolvedValue({ ...fixture.profile, display_name: "Asha Rao" });
    fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "Asha Rao" } });
    // Typing alone does not change either avatar.
    expect(avatar()).toHaveTextContent("TT");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save changes" })));
    await waitFor(() => expect(screen.getByRole("button", { name: "Account menu AR" })).toBeVisible());
    expect(avatar()).toHaveTextContent("AR");
  });
  it("use the Google name, then the email, when no display name is saved", async () => {
    auth.getSession.mockResolvedValue({ data: { session: { ...session, user: { ...session.user, user_metadata: { full_name: "Gita Shah" } } } } });
    apiMock.me.mockResolvedValue({ ...fixture.profile, display_name: null });
    const { unmount } = view();
    expect(await screen.findByRole("button", { name: "Account menu GS" })).toBeVisible();
    await screen.findByText("Gita Shah");
    expect(avatar()).toHaveTextContent("GS");
    unmount();
    auth.getSession.mockResolvedValue({ data: { session: { ...session, user: { ...session.user, user_metadata: {} } } } });
    view();
    expect(await screen.findByRole("button", { name: "Account menu TR" })).toBeVisible();
    await screen.findByRole("heading", { name: "Profile" });
    expect(avatar()).toHaveTextContent("TR");
  });
});
