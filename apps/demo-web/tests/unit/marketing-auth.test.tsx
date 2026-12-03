import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import { AuthPage } from "@/components/auth";
import { auth, session } from "../helpers/auth";
import { navigation } from "../helpers/navigation";

const credentials = () => {
  fireEvent.change(screen.getByPlaceholderText("you@example.com"), { target: { value: " traveller@example.test " } });
  fireEvent.change(screen.getByPlaceholderText("At least 8 characters"), { target: { value: "Strong-password-123" } });
};
it("describes supported planning and labels its examples without invented social proof", () => {
  const { container } = render(<Home />);
  expect(screen.getByRole("heading", { name: /step by step/ })).toBeVisible();
  expect(screen.getByText("Illustrative preview • Jaipur")).toBeVisible();
  expect(screen.getByRole("heading", { name: "Keep versions" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "Read the sources" })).toBeVisible();
  expect(container).not.toHaveTextContent(/12k|trips planned|avg rating|less travel time|swap any place|one chat|Loved by travellers/i);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: " Jaipur with family " } });
  fireEvent.click(screen.getByRole("button", { name: "Plan trip" }));
  expect(navigation.router.push).toHaveBeenCalledWith("/trips/new/?q=Jaipur%20with%20family");
  fireEvent.click(screen.getByRole("button", { name: /3\. Review and edit/ }));
  expect(screen.getByText(/Move, retime, remove or lock stops/)).toBeVisible();
});

describe("sign-in and registration", () => {
  it("uses illustration copy rather than invented ratings, prices or collaboration", async () => {
    const { container } = render(<AuthPage mode="up" />);
    expect(screen.getByText("Save your trips and revisit itinerary versions.")).toBeVisible();
    expect(container).not.toHaveTextContent(/12k|collaborate|AI curated|₹900|★ 4\./);
    fireEvent.click(screen.getByRole("button", { name: "Show Jaipur" }));
    expect(screen.getByText("Review your stops in Jaipur")).toBeVisible();
    await waitFor(() => expect(auth.getSession).toHaveBeenCalled());
  });
  it("shows a setup error without attempting authentication", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", ""); render(<AuthPage mode="in" />);
    expect(screen.getByRole("heading", { name: "Environment setup required" })).toBeVisible(); expect(auth.getSession).not.toHaveBeenCalled();
  });
  it("validates email/password and exposes a password visibility control", async () => {
    render(<AuthPage mode="in" />); fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Enter a valid email address.")).toBeVisible();
    fireEvent.change(screen.getByPlaceholderText("you@example.com"), { target: { value: "t@example.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" })); expect(await screen.findByText("Password must be at least 8 characters.")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Show password" })); expect(screen.getByPlaceholderText("At least 8 characters")).toHaveAttribute("type", "text");
    fireEvent.click(screen.getByRole("button", { name: "Hide password" })); expect(screen.getByPlaceholderText("At least 8 characters")).toHaveAttribute("type", "password");
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });
  it("surfaces an authentication error and allows another attempt", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: new Error("Credentials were rejected") });
    render(<AuthPage mode="in" />); credentials(); fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Credentials were rejected")).toBeVisible(); expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });
  it("signs in with normalized email and returns to the requested local page", async () => {
    vi.useFakeTimers(); window.history.replaceState({}, "", "/sign-in/?next=%2Ftrips%2Ftrip-1%2Fcosts%2F");
    render(<AuthPage mode="in" />); credentials();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Sign in" })));
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: "traveller@example.test", password: "Strong-password-123" });
    expect(screen.getByText("You're in!")).toBeVisible();
    await act(() => vi.advanceTimersByTimeAsync(600)); expect(navigation.router.replace).toHaveBeenCalledWith("/trips/trip-1/costs/");
  });
  it.each(["https://outside.example.test", "//outside.example.test", "/\\outside.example.test", "/\t/outside.example.test"])("uses the dashboard for an external return URL %s", async (next) => {
    auth.getSession.mockResolvedValue({ data: { session } });
    window.history.replaceState({}, "", "/sign-in/?next=" + encodeURIComponent(next)); render(<AuthPage mode="in" />);
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith("/dashboard/"));
  });
  it("asks a new account to confirm email when no session is returned", async () => {
    render(<AuthPage mode="up" />); credentials(); fireEvent.change(screen.getByPlaceholderText("Your name"), { target: { value: " Test Traveller " } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText(/Account created\. Check your email/)).toBeVisible();
    expect(auth.signUp).toHaveBeenCalledWith(expect.objectContaining({ email: "traveller@example.test", options: { data: { display_name: "Test Traveller" }, emailRedirectTo: "http://localhost:3000/dashboard/" } }));
    expect(navigation.router.replace).not.toHaveBeenCalled();
  });
  it.each([
    ["/sign-in/", "in", "http://localhost:3000/dashboard/"],
    ["/sign-in/?next=%2Ftrips%2Ftrip-1%2Fcosts%2F", "in", "http://localhost:3000/trips/trip-1/costs/"],
    ["/sign-up/?next=%2F%2Fevil.example.test", "up", "http://localhost:3000/dashboard/"],
  ] as const)("starts Google sign-in from %s and returns to a safe local page", async (url, mode, redirectTo) => {
    window.history.replaceState({}, "", url);
    render(<AuthPage mode={mode} />);
    const google = screen.getByRole("button", { name: "Continue with Google" });
    await act(async () => fireEvent.click(google));
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({ provider: "google", options: { redirectTo } });
    expect(screen.getByRole("button", { name: "Redirecting to Google…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: mode === "in" ? "Sign in" : "Create account" })).toBeDisabled();
  });
  it("explains a disabled Google provider and keeps email sign-in usable", async () => {
    auth.signInWithOAuth.mockResolvedValue({ data: { provider: "google", url: "" }, error: new Error("Unsupported provider: provider is not enabled") });
    render(<AuthPage mode="in" />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Continue with Google" })));
    expect(await screen.findByRole("alert")).toHaveTextContent("Google sign-in is not available right now. Use email and password.");
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });
  it("does not leave for Google when the project's settings show the provider is off", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ external: { google: false, email: true } }), { status: 200 })));
    render(<AuthPage mode="up" />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Continue with Google" })));
    expect(await screen.findByRole("alert")).toHaveTextContent("Google sign-in is not available right now.");
    expect(auth.signInWithOAuth).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledWith("https://auth.example.test/auth/v1/settings", { headers: { apikey: "public-unit-placeholder" } });
  });
  it("shows a friendly message when Google sign-in cannot start", async () => {
    auth.signInWithOAuth.mockRejectedValue(new Error("network down"));
    render(<AuthPage mode="in" />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Continue with Google" })));
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't start Google sign-in. Try again, or use email and password.");
  });
  it.each(["in", "up"] as const)("shows the Terms and Privacy line under the Google button on the %s page", (mode) => {
    render(<AuthPage mode={mode} />);
    const line = screen.getByText((_, el) => el?.tagName === "P" && /^By continuing you agree to the Terms and Privacy\.$/.test(el.textContent ?? ""));
    expect(within(line).getByRole("link", { name: "Terms" }).getAttribute("href")).toBe("/terms");
    expect(within(line).getByRole("link", { name: "Privacy" }).getAttribute("href")).toBe("/privacy");
    expect(screen.getByRole("button", { name: "Continue with Google" }).compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it.each(["in", "up"] as const)("offers no magic link on the %s page", (mode) => {
    const { container } = render(<AuthPage mode={mode} />);
    expect(container).not.toHaveTextContent(/magic link/i);
    expect(screen.getByRole("button", { name: "Continue with Google" }).querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
  it("validates a reset address and reports successful reset delivery", async () => {
    render(<AuthPage mode="in" />); fireEvent.click(screen.getByRole("button", { name: "Forgot?" }));
    expect(await screen.findByText(/Enter your email above/)).toBeVisible(); credentials(); fireEvent.click(screen.getByRole("button", { name: "Forgot?" }));
    expect(await screen.findByText("Password reset link sent. Check your inbox.")).toBeVisible();
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith("traveller@example.test", { redirectTo: "http://localhost:3000/profile/" });
  });
});
