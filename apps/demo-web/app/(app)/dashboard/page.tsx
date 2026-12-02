"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CountUp, Reveal, Tilt, useToast } from "@/components/fx";
import { useProfile } from "@/components/shell";
import { Empty, ErrorBox, Skeleton } from "@/components/states";
import { Icon } from "@/components/ui";
import { api, destinationPhoto, fmtDate, formatApiError, localIsoDate, money, type Trip } from "@/lib/api";
import { useLoad, useSession } from "@/lib/session";
import { displayName } from "@/lib/initials";

const tone: Record<string, string> = { draft: "bg-sky text-body", ready: "bg-mint-wash text-mint", archived: "bg-line text-muted" };
const filters = ["all", "draft", "ready", "archived"];
const tripHref = (t: Trip) => t.has_itinerary ? `/trips/${t.id}/itinerary/` : t.status === "draft" ? `/trips/new/?draft=${t.id}` : `/trips/${t.id}/generate/`;

function useCountdown(target: string | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const d = target ? Math.max(0, +new Date(target + "T06:00:00") - now) : 0;
  return { d: Math.floor(d / 864e5), h: Math.floor(d / 36e5) % 24, m: Math.floor(d / 6e4) % 60, s: Math.floor(d / 1e3) % 60 };
}

export default function Dashboard() {
  const toast = useToast();
  const router = useRouter();
  const { user } = useSession();
  const { profile } = useProfile();
  const { data, error, loading, reload, setData } = useLoad(() => api.trips(), []);
  const [f, setF] = useState("all");
  const [q, setQ] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const [noLatest, setNoLatest] = useState(false);
  const all = data?.items ?? [];
  const trips = all.filter((t) => t.status !== "archived");
  const today = localIsoDate();
  const next = [...trips].filter((t) => t.start_date >= today).sort((a, b) => a.start_date.localeCompare(b.start_date))[0];
  const cd = useCountdown(next?.start_date);
  const list = (f === "archived" ? all : trips).filter((t) => (f === "all" || t.status === f) && (t.title + t.destination.name).toLowerCase().includes(q.toLowerCase()));
  const errorEmpty = Boolean(!loading && error && all.length === 0);
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  // Google accounts send full_name or name instead of display_name.
  const name = displayName(profile?.display_name, user?.user_metadata) || user?.email?.split("@")[0] || "traveller";

  const remove = async (t: Trip) => {
    if (busyId) return;
    if (!confirm(`Delete “${t.title}”? This cannot be undone.`)) return;
    setBusyId(t.id);
    try {
      await api.deleteTrip(t.id);
      setData((d) => d && { ...d, items: d.items.filter((x) => x.id !== t.id), total: d.total - 1 });
      toast({ text: `Deleted ${t.title}`, icon: "delete" });
    } catch (e) { toast({ text: formatApiError(e), icon: "error" }); }
    finally { setBusyId(null); }
  };
  const duplicate = async (t: Trip) => {
    if (busyId) return;
    setBusyId(t.id);
    try { await api.duplicate(t.id); toast({ text: `Duplicated ${t.title}`, icon: "content_copy" }); reload(); }
    catch (e) { toast({ text: formatApiError(e), icon: "error" }); }
    finally { setBusyId(null); }
  };
  const toggleArchive = async (t: Trip) => {
    if (busyId) return;
    setBusyId(t.id);
    try {
      const updated = await api.updateTrip(t.id, { status: t.status === "archived" ? "ready" : "archived" });
      setData((d) => d && { ...d, items: d.items.map((x) => (x.id === t.id ? updated : x)) });
      toast({ text: `${updated.status === "archived" ? "Archived" : "Restored"} ${t.title}`, icon: "inventory_2" });
    } catch (e) { toast({ text: formatApiError(e), icon: "error" }); }
    finally { setBusyId(null); }
  };
  const openLatest = async () => {
    setOpening(true);
    try {
      const { trip_id } = await api.latestItinerary();
      if (trip_id) router.push(`/trips/${trip_id}/itinerary/`);
      else setNoLatest(true);
    } catch (e) { toast({ text: formatApiError(e), icon: "error" }); }
    finally { setOpening(false); }
  };

  return (
    <main id="main-content" className="mx-auto max-w-[1440px] px-4 py-8 md:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <p className="label text-coral">Dashboard</p>
          <h1 className="mt-1 text-[32px] font-extrabold leading-10 tracking-tight">{greet}, {name} 👋</h1>
          <p className="mt-1 text-sm text-body">{loading ? "Loading your trips…" : `You have ${trips.length} trip${trips.length === 1 ? "" : "s"}. Pick one up or start something new.`}</p>
        </motion.div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={openLatest} disabled={opening} className="btn-soft min-h-[44px]"><Icon name="history" className="!text-[16px]" />Open latest</button>
          <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}><Link href="/trips/new/" className="btn-primary"><Icon name="add" />New trip</Link></motion.div>
        </div>
      </div>

      {noLatest && (
        <div role="status" className="mt-6">
          <Empty icon="auto_awesome" title="No saved itinerary yet" text={trips[0] ? `Finish ${trips[0].title} and generate its itinerary. It will then open from here.` : "Plan a trip and generate its itinerary. It will then open from here."}
            action={<Link href={trips[0] ? tripHref(trips[0]) : "/trips/new/"} className="btn-primary"><Icon name="auto_awesome" />Generate itinerary</Link>} />
        </div>
      )}

      {error && <div className="mt-6"><ErrorBox error={error} onRetry={reload} /></div>}

      {next && (
        <Reveal className="mt-6" immediate>
          <Link href={tripHref(next)} className="group relative block overflow-hidden rounded-3xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={destinationPhoto(next.destination.name)} alt="" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
            <div className="absolute inset-0 bg-gradient-to-r from-slate/90 via-slate/70 to-slate/45" />
            <div className="relative flex flex-col gap-6 p-6 text-white md:flex-row md:items-center md:justify-between md:p-8">
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold backdrop-blur"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-coral" />Next trip</span>
                <h2 className="mt-2 text-2xl font-extrabold md:text-3xl">{next.title}</h2>
                <p className="text-sm text-white/85">{next.destination.name} • {fmtDate(next.start_date, { month: "short", day: "numeric" })} – {fmtDate(next.end_date, { month: "short", day: "numeric" })}</p>
              </div>
              <div className="flex shrink-0 gap-2">
                {[["Days", cd.d], ["Hrs", cd.h], ["Min", cd.m], ["Sec", cd.s]].map(([l, v]) => (
                  <div key={l} className="w-16 rounded-xl border border-white/25 bg-slate/60 py-2 text-center shadow-sm backdrop-blur-md">
                    <AnimatePresence mode="popLayout"><motion.p key={v as number} initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 10, opacity: 0 }} className="text-2xl font-extrabold tabular-nums text-white">{String(v).padStart(2, "0")}</motion.p></AnimatePresence>
                    <p className="text-[10px] font-semibold uppercase text-white/90">{l}</p>
                  </div>
                ))}
              </div>
            </div>
          </Link>
        </Reveal>
      )}

      {!errorEmpty && (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {[["luggage", "Trips", trips.length], ["event_available", "With itinerary", trips.filter((t) => t.has_itinerary).length], ["calendar_month", "Days of travel", trips.reduce((s, t) => s + t.num_days, 0)]].map(([i, l, v], k) => (
              <Reveal key={l as string} delay={k * 0.08} immediate>
                <motion.div whileHover={{ y: -4 }} className="card flex items-center gap-4 p-5">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-coral-wash text-coral"><Icon name={i as string} /></span>
                  <div><p className="text-2xl font-extrabold">{loading ? "–" : <CountUp to={v as number} immediate />}</p><p className="text-xs font-semibold text-muted">{l}</p></div>
                </motion.div>
              </Reveal>
            ))}
          </div>

          <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <h2 className="text-xl font-bold">My trips</h2>
            {all.length > 0 && (
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
                <div className="relative w-full sm:w-auto"><Icon name="search" className="pointer-events-none absolute left-3 top-2.5 !text-[16px] text-muted" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} disabled={loading} aria-label="Search trips" placeholder="Search trips" className="input !h-9 w-full pl-9 !text-[13px] disabled:cursor-not-allowed disabled:opacity-50 sm:!w-48" /></div>
                <div className="flex w-fit max-w-full flex-wrap rounded-full bg-sky p-1">
                  {filters.map((x) => (
                    <button key={x} type="button" disabled={loading} onClick={() => setF(x)} className={`relative min-h-[44px] rounded-full px-3 py-1 text-xs font-semibold capitalize disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0 ${f === x ? "text-white" : "text-muted"}`}>
                      {f === x && <motion.span layoutId="tripf" className="absolute inset-0 rounded-full bg-slate" />}<span className="relative">{x}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {loading ? (
            <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-72" />)}</div>
          ) : all.length === 0 ? (
            <div className="mt-4"><Empty icon="flight_takeoff" title="No trips yet" text="Create your first trip and let the AI build a day-by-day plan." action={<Link href="/trips/new/" className="btn-primary"><Icon name="add" />Plan a trip</Link>} /></div>
          ) : (
            <motion.div layout className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence mode="popLayout">
                {list.map((t) => (
                  <motion.div key={t.id} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
                    <Tilt className="h-full">
                      <div className="card group relative h-full overflow-hidden">
                        <Link href={tripHref(t)} className="block">
                          <div className="relative h-44 overflow-hidden">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={destinationPhoto(t.destination.name)} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />
                            <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ${tone[t.status]}`}>{t.status}</span>
                            {!t.has_itinerary && <span className="absolute bottom-3 left-3 rounded-full bg-coral px-2.5 py-1 text-[11px] font-bold text-white">Needs itinerary</span>}
                          </div>
                          <div className="p-5">
                            <p className="text-lg font-bold">{t.title}</p>
                            <p className="mt-1 flex items-center gap-1 text-sm text-body"><Icon name="location_on" className="!text-[16px] text-coral" />{t.destination.name}</p>
                            <div className="mt-4 flex items-center justify-between gap-3 text-xs font-semibold text-muted">
                              <span className="min-w-0">{fmtDate(t.start_date, { month: "short", day: "numeric" })} – {fmtDate(t.end_date, { month: "short", day: "numeric" })} • {t.num_days} days{t.budget ? ` • ${money(t.budget.amount, t.budget.currency)}` : ""}</span>
                              <span className="flex shrink-0 items-center gap-1 whitespace-nowrap text-coral transition-transform group-hover:translate-x-1">Open<Icon name="arrow_forward" className="!text-[14px]" /></span>
                            </div>
                          </div>
                        </Link>
                        <div className="absolute right-3 top-3 flex gap-1.5 opacity-100 transition lg:[@media(hover:hover)_and_(pointer:fine)]:opacity-0 lg:[@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100 lg:[@media(hover:hover)_and_(pointer:fine)]:group-focus-within:opacity-100">
                          <button type="button" disabled={busyId === t.id} onClick={() => duplicate(t)} className="glass grid h-11 w-11 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral disabled:opacity-50 lg:[@media(hover:hover)_and_(pointer:fine)]:h-9 lg:[@media(hover:hover)_and_(pointer:fine)]:w-9" aria-label="Duplicate trip"><Icon name="content_copy" className="!text-[17px] lg:[@media(hover:hover)_and_(pointer:fine)]:!text-[15px]" /></button>
                          <button type="button" disabled={busyId === t.id} onClick={() => toggleArchive(t)} className="glass grid h-11 w-11 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral disabled:opacity-50 lg:[@media(hover:hover)_and_(pointer:fine)]:h-9 lg:[@media(hover:hover)_and_(pointer:fine)]:w-9" aria-label={t.status === "archived" ? "Restore trip" : "Archive trip"}><Icon name={t.status === "archived" ? "unarchive" : "archive"} className="!text-[17px] lg:[@media(hover:hover)_and_(pointer:fine)]:!text-[15px]" /></button>
                          <button type="button" disabled={busyId === t.id} onClick={() => remove(t)} className="glass grid h-11 w-11 place-items-center rounded-full text-coral focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral disabled:opacity-50 lg:[@media(hover:hover)_and_(pointer:fine)]:h-9 lg:[@media(hover:hover)_and_(pointer:fine)]:w-9" aria-label="Delete trip"><Icon name="delete" className="!text-[17px] lg:[@media(hover:hover)_and_(pointer:fine)]:!text-[15px]" /></button>
                        </div>
                      </div>
                    </Tilt>
                  </motion.div>
                ))}
                <motion.div key="new" layout>
                  <Link href="/trips/new/" className="group grid h-full min-h-[302px] place-items-center rounded-2xl border-2 border-dashed border-line text-center text-muted transition hover:border-coral hover:bg-coral-wash/40 hover:text-coral">
                    <div><motion.span whileHover={{ rotate: 90 }} className="inline-block"><Icon name="add_circle" className="!text-[40px]" /></motion.span><p className="mt-2 font-semibold">Plan a new trip</p></div>
                  </Link>
                </motion.div>
              </AnimatePresence>
            </motion.div>
          )}
          {!loading && all.length > 0 && list.length === 0 && (
            <p className="mt-4 text-sm text-muted">
              {q.trim() ? `No ${f === "all" ? "" : `${f} `}trips match “${q.trim()}”.` : `No ${f === "all" ? "active" : f} trips.`}
            </p>
          )}
        </>
      )}
    </main>
  );
}
