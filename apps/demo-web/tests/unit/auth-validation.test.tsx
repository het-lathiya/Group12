/** RUN-147: sign-up and sign-in input rules and the email confirmation flow (components/auth.tsx). */
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthPage, RESEND_COOLDOWN_S } from "@/components/auth";
import { auth } from "../helpers/auth";

const emailField = () => screen.getByPlaceholderText("you@example.com");
const passwordField = () => screen.getByPlaceholderText("At least 8 characters");
const fill = (email: string, password: string) => {
  fireEvent.change(emailField(), { target: { value: email } });
  fireEvent.change(passwordField(), { target: { value: password } });
};
const resendButton = () => screen.getByRole("button", { name: /Resend confirmation email/ });

afterEach(() => { vi.useRealTimers(); });

describe("sign-up email and password rules", () => {
  it("suggests a corrected domain, blocks submit and applies the suggestion on click", async () => {
    render(<AuthPage mode="up" />);
    fill("abc@gmail.con", "Abcdef!1");
    expect(screen.getByText(/Did you mean/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Did you mean abc@gmail.com?");
    expect(auth.signUp).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "abc@gmail.com" }));
    expect(emailField()).toHaveValue("abc@gmail.com");
  });
  it.each(["a..b@gmail.com", ".a@x.com", "a.@x.com", "a@x", "a@x.c", "abcde@gmail.com"])("rejects %s with the email message", async (email) => {
    render(<AuthPage mode="up" />);
    fill(email, "Abcdef!1");
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Enter a valid email address.");
    expect(auth.signUp).not.toHaveBeenCalled();
  });
  it("shows a live checklist that turns green as each requirement is met", () => {
    render(<AuthPage mode="up" />);
    const list = screen.getByRole("list", { name: "Password requirements" });
    expect(within(list).getAllByRole("listitem").map((li) => li.dataset.met)).toEqual(["false", "false", "false", "false"]);
    fireEvent.change(passwordField(), { target: { value: "abcdefgh" } });
    expect(within(list).getAllByRole("listitem").map((li) => li.dataset.met)).toEqual(["true", "false", "false", "false"]);
    fireEvent.change(passwordField(), { target: { value: "Abcdef!1" } });
    expect(within(list).getAllByRole("listitem").map((li) => li.dataset.met)).toEqual(["true", "true", "true", "true"]);
  });
  it.each([
    ["abcdefgh", "Use 8 to 72 characters with an uppercase letter, a lowercase letter, a digit and a symbol."],
    ["Abcdefg1", "Use 8 to 72 characters with an uppercase letter, a lowercase letter, a digit and a symbol."],
    ["ABCDEFG1!", "Use 8 to 72 characters with an uppercase letter, a lowercase letter, a digit and a symbol."],
    ["Traveller-1", "Password must not contain your email."],
    [" Abcdef!1", "Password must not start or end with a space."],
  ])("blocks the password %j before calling Supabase", async (pw, message) => {
    render(<AuthPage mode="up" />);
    fill("Traveller@Example.test", pw);
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(auth.signUp).not.toHaveBeenCalled();
  });
  it("shows Supabase's own message when it still rejects a password as weak", async () => {
    auth.signUp.mockResolvedValue({ data: { session: null }, error: new Error("Password is known to be weak and easy to guess, please choose a different one.") });
    render(<AuthPage mode="up" />);
    fill("traveller@example.test", "Abcdef!1");
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Password is known to be weak");
  });
});

describe("email confirmation", () => {
  it("keeps the check-your-email screen with a resend button that waits 60 s after each send", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    render(<AuthPage mode="up" />);
    fill(" Traveller@Example.test ", "Abcdef!1");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Create account" })); });
    expect(screen.getByText("Account created. Check your email (and Spam) to confirm it, then sign in.")).toBeVisible();
    expect(auth.signUp).toHaveBeenCalledWith(expect.objectContaining({ email: "traveller@example.test" }));
    expect(resendButton()).toBeDisabled(); // the sign-up itself sent an email
    for (let i = 0; i < RESEND_COOLDOWN_S; i++) act(() => { vi.advanceTimersByTime(1000); });
    expect(resendButton()).toBeEnabled();
    await act(async () => { fireEvent.click(resendButton()); });
    expect(auth.resend).toHaveBeenCalledWith({ type: "signup", email: "traveller@example.test", options: { emailRedirectTo: "http://localhost:3000/dashboard/" } });
    expect(screen.getByText("Confirmation email sent again. Check your inbox and Spam.")).toBeVisible();
    expect(resendButton()).toBeDisabled();
    expect(resendButton()).toHaveTextContent("(60 s)");
    act(() => { vi.advanceTimersByTime(1000); });
    expect(resendButton()).toHaveTextContent("(59 s)");
  });
  it("maps 'Email not confirmed' on sign-in to a confirm-first message with a resend button", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: new Error("Email not confirmed") });
    render(<AuthPage mode="in" />);
    fill("traveller@example.test", "Abcdef!1");
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Confirm your email first — check your inbox and Spam.");
    expect(resendButton()).toBeEnabled();
    await act(async () => { fireEvent.click(resendButton()); });
    expect(auth.resend).toHaveBeenCalledWith(expect.objectContaining({ type: "signup", email: "traveller@example.test" }));
    expect(resendButton()).toBeDisabled();
  });
  it("maps a confirmation email that could not be sent", async () => {
    auth.signUp.mockResolvedValue({ data: { session: null }, error: new Error("Error sending confirmation email") });
    render(<AuthPage mode="up" />);
    fill("traveller@example.test", "Abcdef!1");
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't send the confirmation email right now. Try again in a minute.");
  });
  it("answers an address that already has an account like a new one", async () => {
    auth.signUp.mockResolvedValue({ data: { session: null }, error: new Error("User already registered") });
    render(<AuthPage mode="up" />);
    fill("traveller@example.test", "Abcdef!1");
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("Account created. Check your email (and Spam) to confirm it, then sign in.")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByText(/already registered/i)).not.toBeInTheDocument();
  });
});
