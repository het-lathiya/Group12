"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect } from "react";
import { AppNav, Footer, TripHeader } from "@/components/ui";
import { ConfigErrorScreen, ErrorBox, FullPageSpinner } from "@/components/states";
import { api, type Profile, type Trip } from "@/lib/api";
import { useLoad, useSession, useTripId } from "@/lib/session";

type ProfileCtxValue = {
  profile?: Profile;
  setProfile: (next: Profile | undefined | ((prev: Profile | undefined) => Profile | undefined)) => void;
  reloadProfile: () => void;
};
const ProfileCtx = createContext<ProfileCtxValue>({ setProfile: () => {}, reloadProfile: () => {} });
export const useProfile = () => useContext(ProfileCtx);

/** Signed-in area: redirects to /sign-in when there is no Supabase session. */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const { status, configError } = useSession();
  const router = useRouter();
  const me = useLoad(status === "signed_in" ? () => api.me() : null, [status]);

  useEffect(() => {
    if (status === "signed_out") {
      const next = window.location.pathname + window.location.search;
      router.replace(`/sign-in/?next=${encodeURIComponent(next)}`);
    }
  }, [status, router]);

  if (status === "misconfigured") return <ConfigErrorScreen message={configError} />;
  if (status !== "signed_in") return <FullPageSpinner text={status === "loading" ? "Checking your session…" : "Redirecting to sign in…"} />;

  return (
    <ProfileCtx.Provider value={{ profile: me.data, setProfile: me.setData, reloadProfile: me.reload }}>
      <div className="flex min-h-screen flex-col pb-20 md:pb-0 print:pb-0">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-moss-deep focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-white"
        >
          Skip to content
        </a>
        <AppNav />
        <div className="flex-1">{children}</div>
        <Footer />
      </div>
    </ProfileCtx.Provider>
  );
}

type TripCtx = { tripId: string; trip?: Trip; reloadTrip: () => void };
const Ctx = createContext<TripCtx>({ tripId: "", reloadTrip: () => {} });
export const useTrip = () => useContext(Ctx);

export function TripShell({ children }: { children: React.ReactNode }) {
  const tripId = useTripId();
  const { data: trip, error, reload } = useLoad(tripId ? () => api.trip(tripId) : null, [tripId]);
  return (
    <Ctx.Provider value={{ tripId, trip, reloadTrip: reload }}>
      {tripId ? <TripHeader trip={trip} tripId={tripId} /> : null}
      <main id="main-content" className="mx-auto max-w-[1440px] px-4 py-6 md:px-6">
        {error ? <ErrorBox error={error} onRetry={reload} /> : tripId ? children : <FullPageSpinner />}
      </main>
    </Ctx.Provider>
  );
}
