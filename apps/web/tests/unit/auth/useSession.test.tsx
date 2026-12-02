import type { Session } from "@supabase/supabase-js";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useSession } from "@/lib/auth/useSession";

const fake = vi.hoisted(() => {
  type Listener = (event: string, session: Session | null) => void;
  return {
    listener: undefined as Listener | undefined,
    getSession: vi.fn(),
    signOut: vi.fn(),
    unsubscribe: vi.fn(),
  };
});

vi.mock("@/lib/auth/supabase", () => ({
  getSupabase: () => ({
    auth: {
      getSession: fake.getSession,
      signOut: fake.signOut,
      onAuthStateChange: (
        listener: (event: string, s: Session | null) => void,
      ) => {
        fake.listener = listener;
        return { data: { subscription: { unsubscribe: fake.unsubscribe } } };
      },
    },
  }),
}));

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
}));

const SESSION = {
  access_token: "token-1",
  user: { id: "u-1", email: "user@example.test" },
} as unknown as Session;

function wrapperFor(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

describe("useSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fake.listener = undefined;
  });

  it("handles initial loading, signed_in, auth changes, pageshow persisted/non-persisted, and signOut", async () => {
    fake.getSession.mockResolvedValueOnce({ data: { session: SESSION } });
    fake.signOut.mockResolvedValue({ error: null });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    queryClient.setQueryData(["trips"], ["cached"]);

    const { result, unmount } = renderHook(() => useSession(), {
      wrapper: wrapperFor(queryClient),
    });

    expect(result.current.status).toBe("loading");
    expect(result.current.session).toBeNull();
    expect(result.current.user).toBeNull();
    expect(result.current.accessToken).toBeNull();

    await waitFor(() => expect(result.current.status).toBe("signed_in"));
    expect(result.current.accessToken).toBe("token-1");
    expect(result.current.user).toEqual(SESSION.user);

    // Non-persisted pageshow is ignored.
    act(() => {
      window.dispatchEvent(
        new PageTransitionEvent("pageshow", { persisted: false }),
      );
    });
    expect(fake.getSession).toHaveBeenCalledTimes(1);

    // Persisted pageshow re-reads session from storage.
    fake.getSession.mockResolvedValueOnce({ data: { session: null } });
    act(() => {
      window.dispatchEvent(
        new PageTransitionEvent("pageshow", { persisted: true }),
      );
    });
    await waitFor(() => expect(result.current.status).toBe("signed_out"));

    // Auth state change updates session again.
    act(() => {
      fake.listener?.("SIGNED_IN", SESSION);
    });
    expect(result.current.status).toBe("signed_in");

    await act(async () => {
      await result.current.signOut();
    });
    expect(fake.signOut).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryData(["trips"])).toBeUndefined();
    expect(replace).toHaveBeenCalledWith("/sign-in");

    unmount();
    expect(fake.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it("ignores async getSession, onAuthStateChange, and pageshow callbacks after unmount", async () => {
    let resolveInitial!: (value: { data: { session: Session | null } }) => void;
    let resolvePageShow!: (value: {
      data: { session: Session | null };
    }) => void;
    fake.getSession
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveInitial = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolvePageShow = resolve;
          }),
      );

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const { unmount } = renderHook(() => useSession(), {
      wrapper: wrapperFor(queryClient),
    });

    act(() => {
      window.dispatchEvent(
        new PageTransitionEvent("pageshow", { persisted: true }),
      );
    });
    unmount();

    await act(async () => {
      resolveInitial({ data: { session: SESSION } });
      resolvePageShow({ data: { session: SESSION } });
      fake.listener?.("SIGNED_IN", SESSION);
    });
    expect(fake.unsubscribe).toHaveBeenCalledTimes(1);
  });
});
