"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useProfile } from "@/components/shell";
import { fmtDate, money, type Trip } from "@/lib/api";
import { displayName as accountName, initials as initialsOf } from "@/lib/initials";
import { useSession } from "@/lib/session";

export function Icon({ name, className = "", fill = false }: { name: string; className?: string; fill?: boolean }) {
  return <span aria-hidden className={`ms ${fill ? "ms-fill" : ""} ${className}`}>{name}</span>;
}

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 text-[17px] font-extrabold tracking-tight">
      <span className="grid h-8 w-8 place-items-center rounded-xl bg-coral text-white shadow-[0_4px_12px_-2px_rgba(255,90,54,0.5)]">
        <Icon name="travel_explore" className="!text-[18px]" />
      </span>
      TripBook
    </Link>
  );
}

const links = [
  ["My Trips", "/dashboard/"],
  ["New Trip", "/trips/new/"],
  ["Profile", "/profile/"],
];

export function AppNav() {
  const path = usePathname();
  const environmentLabel = process.env.NEXT_PUBLIC_ENV_LABEL?.trim();
  const [mobileMenu, setMobileMenu] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!mobileMenu) return;
    const onPointerDown = (e: MouseEvent) => { if (headerRef.current && !headerRef.current.contains(e.target as Node)) setMobileMenu(false); };
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === "Escape") setMobileMenu(false); };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileMenu]);

  return (
    <header ref={headerRef} className="no-print sticky top-0 z-40 border-b border-hair bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-6 px-4 md:px-6">
        <Logo />
        <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
          {links.map(([l, h]) => {
            const active = path === h || path === h.slice(0, -1);
            return (
              <Link key={l} href={h} aria-current={active ? "page" : undefined} className={`relative rounded-lg px-3 py-2 text-sm font-semibold ${active ? "text-coral" : "text-body hover:bg-canvas"}`}>
                {l}
                {active && <motion.span layoutId="navline" className="absolute inset-x-3 -bottom-[13px] h-0.5 rounded-full bg-coral" />}
              </Link>
            );
          })}
        </nav>
        {environmentLabel && <span className="ml-auto hidden items-center gap-1.5 rounded-full bg-mint-wash px-3 py-1 text-[11px] font-bold text-mint sm:inline-flex">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-mint" />{environmentLabel}
        </span>}
        <div className={`ml-auto flex items-center gap-2 ${environmentLabel ? "sm:ml-0" : ""}`}>
          <AccountMenu onOpen={() => setMobileMenu(false)} />
          <button
            type="button"
            onClick={() => setMobileMenu((m) => !m)}
            aria-label={mobileMenu ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenu}
            aria-controls="mobile-nav-menu"
            className="grid h-11 w-11 place-items-center rounded-lg text-slate hover:bg-canvas md:hidden"
          >
            <Icon name={mobileMenu ? "close" : "menu"} className="!text-[22px]" />
          </button>
        </div>
      </div>
      <AnimatePresence>
        {mobileMenu && (
          <motion.nav
            id="mobile-nav-menu"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden border-t border-hair bg-white md:hidden"
          >
            <div className="mx-auto flex max-w-[1440px] flex-col gap-1 px-4 py-3">
              {links.map(([l, h]) => {
                const active = path === h || path === h.slice(0, -1);
                return (
                  <Link
                    key={l}
                    href={h}
                    onClick={() => setMobileMenu(false)}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-semibold ${active ? "bg-coral-wash text-coral" : "text-body hover:bg-canvas"}`}
                  >
                    {l}
                  </Link>
                );
              })}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

/** The signed-in account button and menu (profile, sign out), used by the app shell and the landing header. */
export function AccountMenu({ onOpen }: { onOpen?: () => void }) {
  const { user, signOut } = useSession();
  const { profile } = useProfile();
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const onPointerDown = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false); };
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false); };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menu]);

  const email = profile?.email ?? user?.email ?? "";
  const displayName = accountName(profile?.display_name, user?.user_metadata);
  const initials = initialsOf(displayName, email);

  return (
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => { setMenu((m) => !m); onOpen?.(); }}
              aria-label={`Account menu ${initials}`}
              aria-expanded={menu}
              aria-controls="account-menu"
              className="grid h-11 w-11 place-items-center rounded-full bg-slate text-xs font-bold text-white"
            >
              {initials}
            </button>
            <AnimatePresence>
              {menu && (
                <motion.div
                  id="account-menu"
                  initial={{ opacity: 0, y: -6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="card absolute right-0 top-12 w-60 max-w-[calc(100vw-2rem)] p-2 shadow-xl"
                >
                  {displayName && <p className="truncate px-3 pt-2 text-sm font-semibold">{displayName}</p>}
                  <p className="truncate px-3 py-2 text-xs text-muted">{email}</p>
                  <Link href="/profile/" onClick={() => setMenu(false)} className="flex min-h-[44px] items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-canvas sm:min-h-0"><Icon name="person" />Profile</Link>
                  <button type="button" onClick={signOut} className="flex min-h-[44px] w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-coral hover:bg-coral-wash sm:min-h-0"><Icon name="logout" />Sign out</button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
  );
}

const tabs = [
  ["Day-by-Day", "itinerary"],
  ["Explore", "explore"],
  ["Edit", "edit"],
  ["Costs", "costs"],
  ["Versions", "versions"],
  ["Summary", "summary"],
];

function subscribePopState(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
}

export function TripHeader({ trip, tripId }: { trip?: Trip; tripId: string }) {
  const path = usePathname();
  const browserPath = useSyncExternalStore(
    subscribePopState,
    () => window.location.pathname,
    () => path,
  );
  const currentPath = path || browserPath;
  const travellers = trip ? trip.adults + trip.children : 0;

  return (
    <section className="no-print border-b border-hair bg-white">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 py-5 md:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 text-xs font-semibold text-muted">
            <Link href="/dashboard/" className="hover:text-coral">My Trips</Link>
            <Icon name="chevron_right" className="!text-[14px]" />
            <span className="text-slate">{trip?.destination.name ?? "…"}</span>
            {trip && (
              <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-sky px-2 py-0.5 text-[11px]">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mint" />Rev {trip.plan_revision} • saved
              </span>
            )}
          </div>
          {tripId && (
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/trips/${tripId}/explore/`} className="btn-soft"><Icon name="travel_explore" className="!text-[16px]" />Find places</Link>
              <Link href={`/trips/${tripId}/summary/`} className="btn-soft"><Icon name="ios_share" className="!text-[16px]" />Summary</Link>
              <Link href={`/trips/${tripId}/generate/`} className="btn-primary"><Icon name="auto_awesome" />{trip?.has_itinerary ? "Regenerate" : "Generate"}</Link>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="label flex items-center gap-1 text-coral"><Icon name="route" className="!text-[14px]" />AI itinerary • validated & costed by the API</p>
            {trip ? (
              <motion.h1 initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-1 max-w-3xl text-2xl font-extrabold leading-tight tracking-tight md:text-[34px] md:leading-[42px]">{trip.title}</motion.h1>
            ) : <div className="mt-2 h-9 w-80 max-w-full animate-pulse rounded-lg bg-line/60" />}
            {trip && (
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="chip"><Icon name="calendar_month" className="!text-[14px] text-coral" />{fmtDate(trip.start_date, { month: "short", day: "numeric" })} – {fmtDate(trip.end_date, { month: "short", day: "numeric" })} ({trip.num_days} Days)</span>
                <span className="chip"><Icon name="group" className="!text-[14px] text-coral" />{travellers} Traveller{travellers === 1 ? "" : "s"}</span>
                {trip.budget && <span className="chip"><Icon name="payments" className="!text-[14px] text-coral" />Budget {money(trip.budget.amount, trip.budget.currency)}</span>}
                <span className={trip.status === "ready" ? "badge-mint !py-1 !text-xs" : "chip"}><Icon name={trip.status === "ready" ? "check_circle" : "edit_note"} className="!text-[14px]" />{trip.status}</span>
                {trip.plan_stale && <span className="chip !border-amber-300 !text-amber-700"><Icon name="warning" className="!text-[14px]" />Plan out of date</span>}
              </div>
            )}
          </div>
          {tripId && (
            <nav aria-label="Trip sections" className="no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-xl bg-sky p-1">
              {tabs.map(([l, seg]) => {
                const href = `/trips/${tripId}/${seg}/`;
                const active = new RegExp(`/${seg}(?:/|$)`).test(currentPath);
                return (
                  <Link key={seg} href={href} className={`relative flex min-h-[44px] shrink-0 items-center rounded-lg px-3 py-1.5 text-xs font-semibold sm:min-h-0 ${active ? "text-slate" : "text-muted hover:text-slate"}`}>
                    {active && <motion.span layoutId="triptab" className="absolute inset-0 rounded-lg bg-white shadow-sm" transition={{ type: "spring", stiffness: 400, damping: 32 }} />}
                    <span className="relative">{l}</span>
                  </Link>
                );
              })}
            </nav>
          )}
        </div>
      </div>
    </section>
  );
}

/** Privacy, Terms and Support are public pages; Google's consent screen links to the first two. */
export function Footer() {
  return (
    <footer className="no-print mt-16 border-t border-hair bg-white">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-6 text-xs text-muted md:px-6">
        <p><span className="font-extrabold text-slate">TripBook</span> © 2026 Group 12. Travel planned with AI.</p>
        {/* Geoapify's free plan requires this link; it matches places to their photos. */}
        <p>
          Place photos matched with{" "}
          <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer" className="underline hover:text-coral">
            Powered by Geoapify<span className="sr-only"> (opens in a new tab)</span>
          </a>{" "}
          · © OpenStreetMap contributors
        </p>
        <nav aria-label="Information" className="flex gap-5">
          <Link href="/privacy/" className="flex min-h-[44px] items-center hover:text-coral sm:min-h-0">Privacy</Link>
          <Link href="/terms/" className="flex min-h-[44px] items-center hover:text-coral sm:min-h-0">Terms</Link>
          <Link href="/support/" className="flex min-h-[44px] items-center hover:text-coral sm:min-h-0">Support</Link>
        </nav>
      </div>
    </footer>
  );
}
