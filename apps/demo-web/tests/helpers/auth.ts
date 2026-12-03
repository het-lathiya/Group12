import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { vi } from "vitest";

export const session: Session = {
  access_token: "unit-access-token", refresh_token: "unit-refresh-token", expires_in: 3600, token_type: "bearer",
  user: { id: "user-1", aud: "authenticated", role: "authenticated", email: "traveller@example.test", app_metadata: {}, user_metadata: { display_name: "Test Traveller" }, created_at: "2026-01-01T00:00:00Z" },
};
type Listener = (event: AuthChangeEvent, value: Session | null) => void;
const listeners = new Set<Listener>();
export const unsubscribe = vi.fn();
export const auth = {
  getSession: vi.fn(async () => ({ data: { session: null as Session | null } })),
  refreshSession: vi.fn(async () => ({ data: { session: null as Session | null } })),
  signOut: vi.fn(async () => ({ error: null })),
  signInWithPassword: vi.fn(async () => ({ error: null as Error | null })),
  signUp: vi.fn(async () => ({ data: { session: null as Session | null }, error: null as Error | null })),
  signInWithOAuth: vi.fn(async () => ({ data: { provider: "google", url: "https://auth.example.test/authorize" }, error: null as Error | null })),
  resetPasswordForEmail: vi.fn(async () => ({ error: null as Error | null })),
  resend: vi.fn(async () => ({ data: {}, error: null as Error | null })),
  updateUser: vi.fn(async () => ({ error: null as Error | null })),
  onAuthStateChange: vi.fn((callback: Listener) => {
    listeners.add(callback);
    return { data: { subscription: { unsubscribe: () => { unsubscribe(); listeners.delete(callback); } } } };
  }),
};
export const createClient = vi.fn(() => ({ auth }));
export function emitAuth(event: AuthChangeEvent, value: Session | null) {
  listeners.forEach((listener) => listener(event, value));
}
export function resetAuth() {
  listeners.clear();
  auth.getSession.mockReset().mockResolvedValue({ data: { session: null } });
  auth.refreshSession.mockReset().mockResolvedValue({ data: { session: null } });
  auth.signOut.mockReset().mockResolvedValue({ error: null });
  auth.signInWithPassword.mockReset().mockResolvedValue({ error: null });
  auth.signUp.mockReset().mockResolvedValue({ data: { session: null }, error: null });
  auth.signInWithOAuth.mockReset().mockResolvedValue({ data: { provider: "google", url: "https://auth.example.test/authorize" }, error: null });
  auth.resetPasswordForEmail.mockReset().mockResolvedValue({ error: null });
  auth.resend.mockReset().mockResolvedValue({ data: {}, error: null });
  auth.updateUser.mockReset().mockResolvedValue({ error: null });
  auth.onAuthStateChange.mockClear();
  unsubscribe.mockClear();
  createClient.mockClear();
}

/** Keep the real browser object while observing the document-navigation boundary. */
export function observeNavigation() {
  const assign = vi.fn();
  const original = window;
  vi.stubGlobal("window", new Proxy(original, {
    get(target, key) {
      if (key === "location") return { pathname: original.location.pathname, search: original.location.search, assign };
      return Reflect.get(target, key, target);
    },
  }));
  return assign;
}
