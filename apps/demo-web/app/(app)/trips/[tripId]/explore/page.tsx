"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { LiveAttribution, PriceUnknown, SourceBadge, useLiveDestination } from "@/components/anycity";
import { useToast } from "@/components/fx";
import { TripMap } from "@/components/map";
import { useTrip } from "@/components/shell";
import { ErrorBox, Skeleton } from "@/components/states";
import { Icon } from "@/components/ui";
import { api, ApiError, categoryIcon, formatApiError, placePhoto, type Place } from "@/lib/api";
import { priceText } from "@/lib/price-label";
import { useLoad } from "@/lib/session";
import { PlaceDetails } from "./place-details";

const PRICE = /^\d{1,10}(\.\d{1,2})?$/;
const distances = [["", "Any distance"], ["1000", "Within 1 km"], ["2000", "Within 2 km"], ["5000", "Within 5 km"], ["10000", "Within 10 km"]];
const cats = [
  ["", "All"],
  ["sight", "Sights"],
  ["museum", "Museums"],
  ["food", "Food"],
  ["nature", "Nature"],
  ["shopping", "Shopping"],
  ["entertainment", "Entertainment"],
  ["religious", "Religious"],
  ["activity", "Activities"],
  ["saved", "Saved"],
];

export default function Explore() {
  const { tripId, trip, reloadTrip } = useTrip();
  const toast = useToast();
  const [cat, setCat] = useState("");
  const [q, setQ] = useState("");
  const [dq, setDq] = useState("");
  const [price, setPrice] = useState("");
  const [dPrice, setDPrice] = useState("");
  const [near, setNear] = useState<Place | null>(null);
  const [within, setWithin] = useState("");
  const filtersRef = useRef<HTMLDivElement>(null);
  // The button that was pressed disappears, so keep keyboard focus on the filters.
  const changeNear = (place: Place | null) => { setNear(place); if (!place) setWithin(""); filtersRef.current?.focus(); };
  const [openId, setOpenId] = useState<string | null>(null);
  const [sel, setSel] = useState<Place | null>(null);
  const [targetDay, setTargetDay] = useState(1);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const { live, attribution } = useLiveDestination(trip?.destination_id);

  useEffect(() => { const t = setTimeout(() => { setDq(q); setDPrice(price.trim()); }, 300); return () => clearTimeout(t); }, [q, price]);

  const priceError = price.trim() !== "" && !PRICE.test(price.trim());
  const filters = {
    q: dq.trim() || undefined,
    category: cat || undefined,
    price_max: PRICE.test(dPrice) ? dPrice : undefined,
    near_lat: near?.lat, near_lon: near?.lon,
    max_distance_m: near && within ? Number(within) : undefined,
  };
  const activeFilters = [filters.q && "search text", filters.category && "category", filters.price_max && "maximum price", filters.max_distance_m && "distance"].filter(Boolean).join(", ");
  const queryKey = JSON.stringify([trip?.destination_id, filters]);
  const queryKeyRef = useRef(queryKey);
  useEffect(() => { queryKeyRef.current = queryKey; }, [queryKey]);

  const places = useLoad(
    trip && cat !== "saved" ? () => api.places({ destination_id: trip.destination_id, ...filters, limit: 50, offset: 0 }) : null,
    [queryKey],
  );
  const saved = useLoad(tripId ? () => api.savedPlaces(tripId) : null, [tripId]);
  const it = useLoad(trip?.has_itinerary ? () => api.itinerary(tripId) : null, [tripId, trip?.has_itinerary]);

  const savedIds = useMemo(() => new Set((saved.data ?? []).map((p) => p.id)), [saved.data]);
  const plannedIds = useMemo(() => new Set((it.data?.days ?? []).flatMap((d) => d.items.map((x) => x.place.id))), [it.data]);
  const list = cat === "saved" ? (saved.data ?? []).filter((p) => p.name.toLowerCase().includes(q.toLowerCase())) : places.data?.items ?? [];
  const loading = cat === "saved" ? saved.loading : (!trip || places.loading);
  const current = sel && list.find((p) => p.id === sel.id) ? sel : list[0];
  const dayNumbers = useMemo(() => Array.from({ length: trip?.num_days ?? 0 }, (_, i) => i + 1), [trip?.num_days]);
  const activeDay = dayNumbers.includes(targetDay) ? targetDay : (dayNumbers[0] ?? 1);
  const hasMore = cat !== "saved" && !!places.data && places.data.items.length < places.data.total;

  const toggle = async (p: Place) => {
    const was = savedIds.has(p.id);
    saved.setData((s) => was ? (s ?? []).filter((x) => x.id !== p.id) : [...(s ?? []), p]);
    try {
      if (was) await api.unsavePlace(tripId, p.id); else await api.savePlace(tripId, p.id);
      toast({ text: was ? `Removed ${p.name}` : `Saved ${p.name}`, icon: "bookmark" });
    } catch (e) {
      saved.reload();
      toast({ text: formatApiError(e), icon: "error" });
    }
  };

  const addToDay = async (p: Place) => {
    if (!trip?.has_itinerary || addingId) return;
    setAddingId(p.id);
    try {
      const rev = it.data?.plan_revision ?? trip.plan_revision;
      const res = await api.addItem(tripId, { day_number: activeDay, place_id: p.id, plan_revision: rev });
      it.setData((d) => {
        if (!d) return d;
        const byNum = new Map(d.days.map((day) => [day.day_number, day]));
        res.changed_days.forEach((c) => byNum.set(c.day_number, c));
        return { ...d, plan_revision: res.plan_revision, totals: res.totals, findings: res.findings, days: [...byNum.values()].sort((a, b) => a.day_number - b.day_number) };
      });
      reloadTrip();
      toast({ text: `Added ${p.name} to Day ${activeDay}`, icon: "add_location_alt" });
    } catch (e) {
      const a = e as ApiError;
      if (a.code === "STALE_PLAN") {
        reloadTrip();
        it.reload();
        toast({ text: "Plan changed elsewhere. Reloaded the latest — please try again.", icon: "error" });
      } else {
        toast({ text: formatApiError(e), icon: "error" });
      }
    } finally {
      setAddingId(null);
    }
  };

  const loadMore = async () => {
    if (!trip || !places.data || loadingMore) return;
    const reqKey = queryKey;
    setLoadingMore(true);
    try {
      const next = await api.places({
        destination_id: trip.destination_id,
        ...filters,
        limit: 50,
        offset: places.data.items.length,
      });
      if (queryKeyRef.current !== reqKey) return;
      places.setData((prev) => prev ? { ...next, items: [...prev.items, ...next.items] } : next);
    } catch (e) {
      if (queryKeyRef.current === reqKey) toast({ text: formatApiError(e), icon: "error" });
    } finally {
      if (queryKeyRef.current === reqKey) setLoadingMore(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="min-w-0">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-4 top-3.5 text-muted" aria-hidden="true" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} maxLength={80} placeholder={`Search places in ${trip?.destination.name ?? "…"}`} aria-label={`Search places in ${trip?.destination.name ?? "destination"}`} className="input pl-11 pr-10" />
          {places.loading && cat !== "saved" && <span role="status" aria-label="Searching places" className="absolute right-4 top-4 h-4 w-4 animate-spin rounded-full border-2 border-moss/30 border-t-moss-deep" />}
        </div>
        <div role="group" aria-label="Filter places by category" className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1">
          {cats.map(([v, l]) => (
            <button key={v} type="button" aria-pressed={cat === v} onClick={() => setCat(v)} className={`relative min-h-[44px] shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-deep focus-visible:ring-offset-2 sm:min-h-[32px] sm:px-3 sm:py-1 ${cat === v ? "border-ink text-white" : "border-line bg-white text-body"}`}>
              {cat === v && <motion.span layoutId="excat" className="absolute inset-0 rounded-full bg-ink" />}
              <span className="relative">{l}{v === "saved" && ` (${savedIds.size})`}</span>
            </button>
          ))}
        </div>
        {cat !== "saved" && (
          <div ref={filtersRef} tabIndex={-1} role="group" aria-label="Price and distance filters" className="mt-3 flex scroll-mt-24 flex-wrap items-end gap-3 rounded-2xl">
            <label className="grid text-xs font-semibold text-body">Maximum price{trip ? ` (${trip.destination.currency})` : ""}
              <input type="text" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Any" aria-invalid={priceError} aria-describedby="price-hint" className="input mt-1 !h-11 !w-36 !text-xs" />
            </label>
            {near ? (
              <>
                <label className="grid text-xs font-semibold text-body">Distance from {near.name}
                  <select value={within} onChange={(e) => setWithin(e.target.value)} className="input mt-1 !h-11 !w-40 !text-xs">{distances.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                </label>
                <button type="button" onClick={() => changeNear(null)} className="btn-soft min-h-[44px] !text-xs">Clear distance</button>
              </>
            ) : <p className="max-w-60 text-xs text-muted">To sort by distance, choose “Near here” on a place.</p>}
            <p id="price-hint" aria-live="polite" className={`basis-full text-xs ${priceError ? "text-danger" : "text-muted"}`}>{priceError ? "Enter a price such as 500 or 99.50." : filters.price_max ? "Places with an unknown price are hidden." : ""}</p>
          </div>
        )}
        {places.error && cat !== "saved" && <div className="mt-4"><ErrorBox error={places.error} onRetry={places.reload} /></div>}
        {saved.error && cat === "saved" && <div className="mt-4"><ErrorBox error={saved.error} onRetry={saved.reload} /></div>}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <p aria-live="polite" className="text-xs text-muted">{loading ? "Searching…" : `${list.length} place${list.length === 1 ? "" : "s"}${cat !== "saved" && places.data ? ` of ${places.data.total}` : ""}`}</p>
          {trip?.has_itinerary && dayNumbers.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted">Add places to</span>
              <select value={activeDay} onChange={(e) => setTargetDay(+e.target.value)} className="input !h-11 !w-28 !text-xs sm:!h-8" aria-label="Target day for adding places">
                {dayNumbers.map((n) => <option key={n} value={n}>Day {n}</option>)}
              </select>
            </div>
          )}
        </div>
        <motion.div layout className="mt-3 grid gap-4 sm:grid-cols-2">
          {loading && list.length === 0 && (
            <div role="status" aria-label="Loading places" className="col-span-full grid gap-4 sm:grid-cols-2">
              {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-60" />)}
            </div>
          )}
          <AnimatePresence mode="popLayout">
            {list.map((p, i) => {
              const inItinerary = plannedIds.has(p.id);
              const isSaved = savedIds.has(p.id);
              const isSelected = current?.id === p.id;
              return (
                <motion.article key={p.id} layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ delay: Math.min(i, 8) * 0.03 }}
                  tabIndex={0} aria-current={isSelected ? "true" : undefined} onClick={() => setSel(p)} onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); setSel(p); } }} whileHover={{ y: -4 }} className={`card cursor-pointer overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-deep focus-visible:ring-offset-2 ${isSelected ? "ring-2 ring-moss/40" : ""}`}>
                  <div className="group relative h-36 overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={placePhoto(p.category)} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />
                    <motion.button type="button" whileTap={{ scale: 1.4 }} onClick={(e) => { e.stopPropagation(); toggle(p); }} className="glass absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-deep focus-visible:ring-offset-2 sm:h-9 sm:w-9" aria-label={`Save ${p.name}`} aria-pressed={isSaved}>
                      <Icon name="bookmark" fill={isSaved} className={`!text-[18px] sm:!text-[16px] ${isSaved ? "text-moss-deep" : "text-body"}`} aria-hidden="true" />
                    </motion.button>
                    {p.verification_status === "curated_checked" && <span className="absolute left-2 top-2 badge-mint !bg-white">✓ Curated</span>}
                  </div>
                  <div className="p-4">
                    <p className="label flex items-center capitalize gap-1 text-moss-deep"><Icon name={categoryIcon[p.category] ?? "place"} className="!text-[13px]" aria-hidden="true" />{p.category}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 font-semibold">{p.name}<SourceBadge live={live} sourceName={p.source_name} /></p>
                    <div className="mt-2 flex items-center justify-between gap-2 text-xs text-body">
                      <span>{p.typical_duration_min} min{p.suitability.step_free ? " • step-free" : ""}{p.suitability.child_friendly ? " • kids" : ""}{p.distance_m != null ? ` • ${(p.distance_m / 1000).toFixed(1)} km away` : ""}</span>
                      {!p.price || p.price_label === "unavailable" || p.price.label === "unavailable" ? <PriceUnknown /> : <span className="shrink-0">{priceText(p.price.min, p.price.max, p.price.currency, p.verification_status === "imported_osm")}</span>}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" aria-expanded={openId === p.id} aria-label={`${openId === p.id ? "Less" : "Details"}: ${p.name}`} onClick={(e) => { e.stopPropagation(); setOpenId(openId === p.id ? null : p.id); }} className="min-h-[44px] rounded-md bg-sky px-3 py-1 text-[11px] font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-deep sm:min-h-[30px]">{openId === p.id ? "Less" : "Details"}</button>
                      {cat !== "saved" && near?.id !== p.id && <button type="button" aria-label={`Near here: ${p.name}`} onClick={(e) => { e.stopPropagation(); changeNear(p); }} className="min-h-[44px] rounded-md bg-sky px-3 py-1 text-[11px] font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-deep sm:min-h-[30px]">Near here</button>}
                    </div>
                    {openId === p.id && <PlaceDetails id={p.id} live={live} />}
                    {trip?.has_itinerary && p.category !== "stay" && (
                      <div className="mt-3 flex items-center justify-between border-t border-hair pt-3">
                        {inItinerary ? <span className="badge-mint">In itinerary</span> : <span className="text-[11px] text-muted">Not in plan yet</span>}
                        <motion.button type="button" whileTap={{ scale: 0.92 }} disabled={addingId !== null} onClick={(e) => { e.stopPropagation(); addToDay(p); }}
                          className="flex min-h-[44px] items-center gap-1 rounded-lg border border-line px-3 py-1 text-[11px] font-semibold text-moss-deep hover:bg-moss-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-deep disabled:opacity-40 sm:min-h-[30px] sm:px-2.5">
                          {addingId === p.id ? "Adding…" : <><Icon name="add" className="!text-[14px]" aria-hidden="true" />Add to Day {activeDay}</>}
                        </motion.button>
                      </div>
                    )}
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </motion.div>
        {hasMore && (
          <div className="mt-5 flex justify-center">
            <button type="button" disabled={loadingMore} onClick={loadMore} className="btn-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-deep focus-visible:ring-offset-2 disabled:opacity-50">
              {loadingMore ? "Loading more…" : `Load more places (${places.data!.total - places.data!.items.length} remaining)`}
            </button>
          </div>
        )}
        {!loading && !(cat === "saved" && saved.error) && !(cat !== "saved" && places.error) && list.length === 0 && (
          <p className="py-10 text-center text-muted">{cat === "saved" ? "No saved places yet. Tap the bookmark on any place." : `No places match.${activeFilters ? ` Try changing or clearing: ${activeFilters}.` : ""}`}</p>
        )}
      </div>
      <aside aria-label="Places map" className="card h-[420px] overflow-hidden p-0 lg:sticky lg:top-20 lg:h-[calc(100vh-7rem)]">
        <div className="relative h-full">
          <TripMap route={false} pins={list.map((p) => ({ id: p.id, lat: p.lat, lon: p.lon, color: savedIds.has(p.id) ? "#1c2822" : "#2f6b4f" }))} selected={current?.id} onSelect={(id) => setSel(list.find((x) => x.id === id) ?? null)} />
          {current && (
            <AnimatePresence mode="wait">
              <motion.div key={current.id} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="glass absolute left-3 right-14 top-3 rounded-xl p-3 shadow-lg">
                <p className="truncate text-sm font-bold">{current.name}</p>
                <p className="truncate text-xs capitalize text-body">{current.category} • {current.tags.slice(0, 3).join(", ")}</p>
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </aside>
      <LiveAttribution attribution={attribution} />
    </div>
  );
}
