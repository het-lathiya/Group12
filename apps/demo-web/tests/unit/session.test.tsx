import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useLoad, useSession, useTripId } from "@/lib/session";
import { auth, emitAuth, observeNavigation, session, unsubscribe } from "../helpers/auth";
import { navigation } from "../helpers/navigation";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}

describe("session lifecycle", () => {
  it("shows a configuration failure without calling auth", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    const { result } = renderHook(useSession);
    expect(result.current.status).toBe("misconfigured");
    expect(result.current.configError).toContain("not configured");
    expect(auth.getSession).not.toHaveBeenCalled();
  });
  it("loads the session, follows token/sign-out events and unsubscribes", async () => {
    auth.getSession.mockResolvedValue({ data: { session } });
    const { result, unmount } = renderHook(useSession);
    expect(result.current.status).toBe("loading");
    await waitFor(() => expect(result.current.user?.id).toBe("user-1"));
    expect(result.current.status).toBe("signed_in");
    act(() => emitAuth("TOKEN_REFRESHED", { ...session, access_token: "new-token" }));
    expect(result.current.session?.access_token).toBe("new-token");
    act(() => emitAuth("SIGNED_OUT", null));
    expect(result.current.status).toBe("signed_out");
    unmount();
    expect(unsubscribe).toHaveBeenCalledOnce();
  });
  it("treats a missing or failed session read as signed out", async () => {
    auth.getSession.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(useSession);
    await waitFor(() => expect(result.current.status).toBe("signed_out"));
    expect(result.current.session).toBeNull();
  });
  it("allows an auth callback to complete before redirecting a signed-out visitor", async () => {
    vi.useFakeTimers();
    window.history.replaceState({}, "", "/dashboard/?code=sample-code");
    const { result } = renderHook(useSession);
    await act(async () => { await Promise.resolve(); });
    await act(() => vi.advanceTimersByTimeAsync(2999));
    expect(result.current.status).toBe("loading");
    act(() => emitAuth("SIGNED_IN", session));
    await act(() => vi.advanceTimersByTimeAsync(3001));
    expect(result.current.status).toBe("signed_in");
  });
  it("ends callback grace time if no session arrives", async () => {
    vi.useFakeTimers();
    window.history.replaceState({}, "", "/dashboard/#access_token=example");
    const { result } = renderHook(useSession);
    await act(async () => { await Promise.resolve(); });
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(result.current.status).toBe("signed_out");
  });
  it("ignores a late session read after unmount", async () => {
    const pending = deferred<{ data: { session: typeof session } }>();
    auth.getSession.mockReturnValue(pending.promise);
    const { unmount } = renderHook(useSession);
    unmount();
    await act(async () => pending.resolve({ data: { session } }));
    expect(unsubscribe).toHaveBeenCalledOnce();
  });
  it("signs out before requesting a document navigation", async () => {
    const { result } = renderHook(useSession);
    await waitFor(() => expect(result.current.status).toBe("signed_out"));
    const assign = observeNavigation();
    await act(async () => result.current.signOut());
    expect(auth.signOut).toHaveBeenCalledOnce();
    expect(assign).toHaveBeenCalledWith("/sign-in/");
  });
});

describe("trip address selection", () => {
  it("prefers the real route parameter", () => {
    navigation.params = { tripId: "param-trip" };
    navigation.pathname = "/trips/path-trip/costs/";
    expect(renderHook(useTripId).result.current).toBe("param-trip");
  });
  it("resolves the static placeholder from the displayed URL and follows back/forward", () => {
    navigation.params = { tripId: "_" };
    navigation.pathname = "/trips/_/itinerary/";
    window.history.replaceState({}, "", "/trips/visible-trip/itinerary/");
    const { result } = renderHook(useTripId);
    expect(result.current).toBe("visible-trip");
    act(() => { window.history.replaceState({}, "", "/trips/next-trip/costs/"); window.dispatchEvent(new PopStateEvent("popstate")); });
    expect(result.current).toBe("next-trip");
  });
  it("never treats the creation route as an existing trip", () => {
    navigation.params = { tripId: "new" };
    navigation.pathname = "/trips/new/";
    window.history.replaceState({}, "", "/trips/new/");
    expect(renderHook(useTripId).result.current).toBe("");
  });
});

describe("API-backed view state", () => {
  it("makes no request while disabled and loads when enabled", async () => {
    const load = vi.fn(async () => "loaded");
    const { result, rerender } = renderHook(({ enabled }) => useLoad(enabled ? load : null, [enabled]), { initialProps: { enabled: false } });
    expect(result.current.loading).toBe(false);
    expect(load).not.toHaveBeenCalled();
    rerender({ enabled: true });
    await waitFor(() => expect(result.current.data).toBe("loaded"));
  });
  it("does not display a response from the previous destination after switching", async () => {
    const first = deferred<string>(); const second = deferred<string>();
    const { result, rerender } = renderHook(({ id }) => useLoad(() => id === "first" ? first.promise : second.promise, [id]), { initialProps: { id: "first" } });
    rerender({ id: "second" });
    await act(async () => first.resolve("old city"));
    expect(result.current.data).toBeUndefined();
    await act(async () => second.resolve("new city"));
    expect(result.current.data).toBe("new city");
    expect(result.current.loading).toBe(false);
  });
  it("retains visible data on a failed reload, then recovers", async () => {
    const load = vi.fn<() => Promise<string>>().mockResolvedValueOnce("saved").mockRejectedValueOnce(new Error("try later")).mockResolvedValue("fresh");
    const { result } = renderHook(() => useLoad(load, []));
    await waitFor(() => expect(result.current.data).toBe("saved"));
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.error?.message).toBe("try later"));
    expect(result.current.data).toBe("saved");
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.data).toBe("fresh"));
    expect(result.current.error).toBeNull();
    act(() => result.current.setData((value) => value + " edit"));
    expect(result.current.data).toBe("fresh edit");
    act(() => result.current.setData("replacement"));
    expect(result.current.data).toBe("replacement");
  });
  it("wraps non-Error rejections for an error screen", async () => {
    const { result } = renderHook(() => useLoad(async () => { throw "unavailable"; }, []));
    await waitFor(() => expect(result.current.error?.message).toBe("unavailable"));
  });
});
