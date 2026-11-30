"use client";

import type { Session } from "@supabase/supabase-js";
import { useParams, usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { supabase, supabaseConfigError } from "@/lib/api";

function hasAuthCallbackParams(): boolean {
  if (typeof window === "undefined") return false;
  return /[?&#](code|access_token|refresh_token|token_hash)=/.test(window.location.search + window.location.hash);
}

export function useSession() {
  const configError = supabaseConfigError();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    if (configError) return;
    let on = true;
    let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
    const { data: sub } = supabase().auth.onAuthStateChange((_e, s) => {
      if (!on) return;
      if (fallbackTimer) clearTimeout(fallbackTimer);
      setSession(s);
    });
    supabase().auth.getSession().then(({ data }) => {
      if (!on) return;
      if (data.session) {
        setSession(data.session);
      } else if (hasAuthCallbackParams()) {
        // Give Supabase PKCE / hash token exchange a moment to finish before redirecting away.
        fallbackTimer = setTimeout(() => { if (on) setSession((cur) => (cur === undefined ? null : cur)); }, 3000);
      } else {
        setSession(null);
      }
    }, () => { if (on) setSession(null); });
    return () => {
      on = false;
      if (fallbackTimer) clearTimeout(fallbackTimer);
      sub.subscription.unsubscribe();
    };
  }, [configError]);

  const signOut = useCallback(async () => {
    if (!configError) await supabase().auth.signOut();
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- A document reload clears private client state after sign-out.
    window.location.assign("/sign-in/");
  }, [configError]);

  if (configError) {
    return { status: "misconfigured" as const, configError, session: null, user: null, signOut };
  }
  return {
    status: session === undefined ? ("loading" as const) : session ? ("signed_in" as const) : ("signed_out" as const),
    configError: null,
    session: session ?? null,
    user: session?.user ?? null,
    signOut,
  };
}

function subscribePopState(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
}

function extractTripId(pathname: string): string {
  const m = pathname.match(/^\/trips\/([^/?#]+)/);
  return m && m[1] !== "_" && m[1] !== "new" ? m[1] : "";
}

/**
 * The trip id from the URL. On the static AWS build every trip is served from the prerendered
 * /trips/_/... page (Amplify rewrites the real id to "_"), so the id is read from the address bar.
 */
export function useTripId(): string {
  const params = useParams<{ tripId?: string }>();
  const path = usePathname();
  const paramId = params.tripId && params.tripId !== "_" && params.tripId !== "new" ? params.tripId : "";
  const pathId = extractTripId(path);
  const browserId = useSyncExternalStore(
    subscribePopState,
    () => extractTripId(window.location.pathname),
    () => paramId || pathId,
  );
  return paramId || pathId || browserId;
}

type LoadState<T> = { depsKey: string; reqKey: string; data?: T; error: Error | null };

/** Load data from the API with loading / error state and a reload function. */
export function useLoad<T>(fn: (() => Promise<T>) | null, deps: unknown[]) {
  const depsKey = JSON.stringify(deps);
  const [tick, setTick] = useState(0);
  const reqKey = `${depsKey}|${tick}`;
  const [state, setState] = useState<LoadState<T>>({ depsKey: "", reqKey: "", data: undefined, error: null });
  const latestDepsRef = useRef(depsKey);
  useEffect(() => { latestDepsRef.current = depsKey; }, [depsKey]);

  useEffect(() => {
    if (!fn) return;
    let on = true;
    fn().then(
      (d) => { if (on) setState({ depsKey, reqKey, data: d, error: null }); },
      (e) => {
        if (on) {
          const err = e instanceof Error ? e : new Error(String(e));
          setState((prev) => ({ depsKey, reqKey, data: prev.depsKey === depsKey ? prev.data : undefined, error: err }));
        }
      },
    );
    return () => { on = false; };
  }, [depsKey, reqKey, Boolean(fn)]); // eslint-disable-line react-hooks/exhaustive-deps

  const enabled = fn !== null;
  const data = state.depsKey === depsKey ? state.data : undefined;
  const error = state.reqKey === reqKey ? state.error : null;
  const loading = enabled && state.reqKey !== reqKey;

  const setData = useCallback((next: T | undefined | ((prev: T | undefined) => T | undefined)) => {
    if (depsKey !== latestDepsRef.current) return;
    setState((prev) => {
      if (prev.depsKey && prev.depsKey !== depsKey) return prev;
      const current = prev.depsKey === depsKey ? prev.data : undefined;
      const value = typeof next === "function" ? (next as (p: T | undefined) => T | undefined)(current) : next;
      return { depsKey, reqKey: prev.depsKey === depsKey ? prev.reqKey : reqKey, data: value, error: null };
    });
  }, [depsKey, reqKey]);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  return { data, setData, error, loading, reload };
}
