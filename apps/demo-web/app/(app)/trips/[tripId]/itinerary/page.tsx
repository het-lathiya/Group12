"use client";

import Link from "next/link";
import { AnimatePresence, motion, Reorder, useDragControls } from "motion/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Citations, LiveAttribution, PriceUnknown, SourceBadge, useLiveDestination } from "@/components/anycity";
import { useToast } from "@/components/fx";
import { type MapHandle, TripMap } from "@/components/map";
import { useTrip } from "@/components/shell";
import { Empty, ErrorBox, LoadingCards } from "@/components/states";
import { Icon } from "@/components/ui";
import { PlacePhoto } from "@/components/place-photo";
import { api, ApiError, categoryIcon, fmtDate, fmtTime, formatApiError, legIcon, legText, placePhoto, range, type Day, type EditResult, type Finding, type Item, type Itinerary as It, type Place } from "@/lib/api";
import { priceText } from "@/lib/price-label";
import { useLoad } from "@/lib/session";

// White "Day N" text sits on these, so each meets AA 4.5:1.
const dayColor = ["#c93816", "#0f172a", "#047857", "#4f46e5", "#b45309", "#0369a1", "#be185d"];
const sevCls = { error: "bg-coral-wash text-coral-deep", warning: "bg-amber-50 text-amber-700", info: "bg-sky text-body" };
const sevIcon = { error: "error", warning: "warning", info: "info" };

export default function ItineraryPage() {
  const { tripId, trip, reloadTrip } = useTrip();
  const toast = useToast();
  const it = useLoad(() => api.itinerary(tripId), [tripId]);
  const places = useLoad(trip ? () => api.places({ destination_id: trip.destination_id, limit: 40 }) : null, [trip?.destination_id]);
  const { live, attribution } = useLiveDestination(trip?.destination_id);
  const [filter, setFilter] = useState(0);
  const [sel, setSel] = useState<string>("");
  const [collapsed, setCollapsed] = useState<number[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [regen, setRegen] = useState<number | null>(null);
  // Focus: the stop to bring into view once its day is open and on the map, and the card to flash.
  const [focusing, setFocusing] = useState<{ id: string; wait: boolean } | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const mapRef = useRef<MapHandle>(null);

  const mounted = useRef(true);
  const revRef = useRef(0);
  const busyRef = useRef(false);
  const regenRef = useRef<number | null>(null);
  const dragRef = useRef<{ dayN: number; item: Item; origIndex: number; latest: Item[] } | null>(null);

  const data = it.data;
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  // Publish the loaded revision before a stop's edit controls can handle an interaction.
  useLayoutEffect(() => {
    if (data) revRef.current = data.plan_revision;
  }, [data]);
  useEffect(() => { busyRef.current = busy; }, [busy]);
  useEffect(() => { regenRef.current = regen; }, [regen]);

  const days = useMemo(() => data?.days ?? [], [data]);
  const all = useMemo(() => days.flatMap((d) => d.items.map((x) => ({ ...x, day: d.day_number }))), [days]);
  const selected = all.find((s) => s.id === sel) ?? all[0];
  const pins = useMemo(
    () => all.filter((s) => filter === 0 || s.day === filter).map((s) => ({ id: s.id, lat: s.place.lat, lon: s.place.lon, color: dayColor[(s.day - 1) % dayColor.length] })),
    [all, filter],
  );
  const inPlan = new Set(all.map((x) => x.place.id));

  /** Map "Focus" and plan-check links: open the stop's day, show it on the map, then scroll to its card. */
  const focusStop = (id: string) => {
    const stop = all.find((s) => s.id === id);
    if (!stop) return;
    setSel(id);
    if (filter !== 0 && filter !== stop.day) setFilter(stop.day);
    const wasCollapsed = collapsed.includes(stop.day);
    if (wasCollapsed) setCollapsed((c) => c.filter((x) => x !== stop.day));
    setFocusing({ id, wait: wasCollapsed });
  };
  const scrollToStop = (id: string) => { setSel(id); document.getElementById("stop-" + id)?.scrollIntoView({ behavior: "smooth", block: "center" }); };

  // Runs after the render that opened the day and changed the map filter, so the card and marker exist.
  useEffect(() => {
    if (!focusing) return;
    mapRef.current?.focus(focusing.id);
    const t = setTimeout(() => {
      const card = document.getElementById("stop-" + focusing.id);
      card?.scrollIntoView({ behavior: "smooth", block: "center" });
      card?.querySelector<HTMLElement>("article")?.focus({ preventScroll: true });
      setFlash(focusing.id);
      setFocusing(null);
    }, focusing.wait ? 320 : 0);
    return () => clearTimeout(t);
  }, [focusing]);
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 1600);
    return () => clearTimeout(t);
  }, [flash]);
  const picks = (places.data?.items ?? []).filter((p) => !inPlan.has(p.id) && p.category !== "stay").slice(0, 12);

  const apply = (r: EditResult) => {
    revRef.current = r.plan_revision;
    it.setData((d) => {
      if (!d) return d;
      const byNum = new Map(d.days.map((day) => [day.day_number, day]));
      r.changed_days.forEach((c) => byNum.set(c.day_number, c));
      const mergedDays = [...byNum.values()].sort((a, b) => a.day_number - b.day_number);
      return { ...d, plan_revision: r.plan_revision, totals: r.totals, findings: r.findings, days: mergedDays };
    });
  };

  const fail = (e: unknown) => {
    const a = e as ApiError;
    toast({ text: a.code === "STALE_PLAN" ? "This plan changed elsewhere. Reloaded the latest." : formatApiError(e), icon: "error" });
    if (a.code === "STALE_PLAN") { it.reload(); reloadTrip(); }
  };

  const onVisualReorder = (dayN: number, next: Item[]) => {
    if (dragRef.current && dragRef.current.dayN === dayN) {
      dragRef.current.latest = next;
    }
    it.setData((d) => d && { ...d, days: d.days.map((day) => (day.day_number === dayN ? { ...day, items: next } : day)) });
  };

  const commitDrag = async () => {
    const active = dragRef.current;
    dragRef.current = null;
    if (!active || !data || busyRef.current || regenRef.current !== null) return;
    const newIndex = active.latest.findIndex((x) => x.id === active.item.id);
    if (newIndex === -1 || newIndex === active.origIndex) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const r = await api.moveItem(active.item.id, { plan_revision: revRef.current, position: newIndex + 1, day_number: active.dayN });
      if (!mounted.current) return;
      apply(r);
      reloadTrip();
      toast({ text: `Moved ${active.item.place.name}. Times updated.`, icon: "swap_vert" });
    } catch (e) {
      if (mounted.current) { fail(e); it.reload(); }
    } finally {
      busyRef.current = false;
      if (mounted.current) setBusy(false);
    }
  };

  const remove = async (dayN: number, x: Item) => {
    if (!data || busyRef.current || regenRef.current !== null) return;
    if (!confirm(`Remove “${x.place.name}” from Day ${dayN}?`)) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const r = await api.deleteItem(x.id, revRef.current);
      if (!mounted.current) return;
      apply(r);
      reloadTrip();
      toast({
        text: `Removed ${x.place.name}`,
        icon: "delete",
        undo: async () => {
          if (!mounted.current || busyRef.current || regenRef.current !== null) return;
          busyRef.current = true;
          setBusy(true);
          try {
            const added = await api.addItem(tripId, { day_number: dayN, place_id: x.place.id, plan_revision: revRef.current });
            if (!mounted.current) return;
            apply(added);
            reloadTrip();
          } catch (e) { if (mounted.current) fail(e); }
          finally { busyRef.current = false; if (mounted.current) setBusy(false); }
        },
      });
    } catch (e) { if (mounted.current) fail(e); }
    finally { busyRef.current = false; if (mounted.current) setBusy(false); }
  };

  const add = async (dayN: number, p: Place) => {
    if (!data || busyRef.current || regenRef.current !== null) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const r = await api.addItem(tripId, { day_number: dayN, place_id: p.id, plan_revision: revRef.current });
      if (!mounted.current) return;
      apply(r);
      reloadTrip();
      toast({ text: `Added ${p.name} to Day ${dayN}`, icon: "add_location_alt" });
    } catch (e) { if (mounted.current) fail(e); }
    finally { busyRef.current = false; if (mounted.current) setBusy(false); }
  };

  const regenerateDay = async (dayN: number) => {
    if (!data || busyRef.current || regenRef.current !== null) return;
    regenRef.current = dayN;
    setRegen(dayN);
    try {
      let g = await api.regenerateDay(tripId, dayN, revRef.current);
      while (g.status !== "completed" && g.status !== "failed") {
        await new Promise((r) => setTimeout(r, 1500));
        if (!mounted.current) return;
        g = await api.generation(g.id);
      }
      if (!mounted.current) return;
      if (g.status === "failed") toast({ text: g.failure_message ?? "Couldn't regenerate that day.", icon: "error" });
      else toast({ text: `Day ${dayN} regenerated`, icon: "auto_awesome" });
      it.reload(); reloadTrip();
    } catch (e) { if (mounted.current) fail(e); }
    finally { regenRef.current = null; if (mounted.current) setRegen(null); }
  };

  if (it.error) {
    if ((it.error as ApiError).code === "NOT_FOUND") return <Empty icon="auto_awesome" title="No itinerary yet" text="Let the AI build a day-by-day plan for this trip." action={<Link href={`/trips/${tripId}/generate/`} className="btn-primary"><Icon name="auto_awesome" />Generate itinerary</Link>} />;
    return <ErrorBox error={it.error} onRetry={it.reload} />;
  }
  if (it.loading && !data) return <div role="status" aria-label="Loading itinerary"><LoadingCards n={4} /></div>;
  if (data && days.every((d) => d.items.length === 0) && !trip?.has_itinerary) {
    return <Empty icon="auto_awesome" title="No itinerary yet" text="Let the AI build a day-by-day plan for this trip." action={<Link href={`/trips/${tripId}/generate/`} className="btn-primary"><Icon name="auto_awesome" />Generate itinerary</Link>} />;
  }
  if (!data) return null;
  const cur = data.totals.currency;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      {/* The left column holds everything that scrolls, including the picks strip, so nothing from it can
          pass under or over the sticky right column; `isolate` keeps dragged cards inside this column. */}
      <div className="relative isolate min-w-0 space-y-8">
        {/* totals strip */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card flex flex-wrap items-center gap-x-6 gap-y-3 p-4 text-sm">
          <div className="flex items-center gap-2"><Icon name="place" className="text-coral" /><b>{all.length}</b> stops</div>
          <div className="flex items-center gap-2"><Icon name="payments" className="text-coral" /><b>{range(data.totals.estimate.min, data.totals.estimate.max, cur)}</b> est.</div>
          <div className="flex items-center gap-2"><Icon name="route" className="text-coral" /><b>{(all.reduce((s, x) => s + (x.travel_from_previous?.distance_m ?? 0), 0) / 1000).toFixed(1)} km</b> travel</div>
          {data.source && <span className={data.source.outcome === "fallback_rule_based" ? "chip" : "badge-mint"}><Icon name={data.source.outcome === "fallback_rule_based" ? "rule" : "auto_awesome"} className="!text-[13px]" />{data.source.outcome === "fallback_rule_based" ? "Rule-based plan" : `AI plan • ${data.source.provider}`}</span>}
          <div role="status" className="ml-auto flex items-center gap-2 text-xs text-muted">{busy ? <><span className="h-3 w-3 animate-spin rounded-full border-2 border-coral/30 border-t-coral" />Saving…</> : <><Icon name="drag_indicator" className="!text-[16px]" aria-hidden="true" />Drag cards to reorder</>}</div>
        </motion.div>

        {days.map((day, d) => {
          const isCol = collapsed.includes(day.day_number);
          const color = dayColor[(day.day_number - 1) % dayColor.length];
          return (
            <section key={day.day_number} aria-label={`Day ${day.day_number}`}>
              <div className="flex items-start gap-2.5 sm:gap-3">
                <button type="button" aria-expanded={!isCol} onClick={() => setCollapsed((c) => isCol ? c.filter((x) => x !== day.day_number) : [...c, day.day_number])} className="flex min-h-[44px] min-w-0 flex-1 items-start gap-2.5 rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral sm:gap-3">
                  <span className="shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold text-white" style={{ background: d === 0 ? "#b52603" : color }}>Day {day.day_number}</span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-bold leading-tight md:text-xl">{day.theme ?? `Day ${day.day_number} in ${trip?.destination.name ?? ""}`}</h2>
                    <p className="text-xs text-slate-600">{fmtDate(day.date)} • {range(day.day_cost.min, day.day_cost.max, day.day_cost.currency)}{day.day_cost.complete ? "" : " (some prices unknown)"}</p>
                  </div>
                </button>
                <span className="shrink-0 rounded-full bg-sky px-2.5 py-1 text-[11px] font-semibold text-body">{day.items.length} stops</span>
                <motion.button type="button" whileTap={{ scale: 0.9 }} disabled={regen !== null || busy} onClick={() => regenerateDay(day.day_number)} title="Regenerate this day with AI"
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-slate-600 hover:bg-coral-wash hover:text-coral-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral disabled:opacity-40 sm:h-9 sm:w-9" aria-label={`Regenerate day ${day.day_number}`}>
                  {regen === day.day_number ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-coral/30 border-t-coral" /> : <Icon name="autorenew" aria-hidden="true" />}
                </motion.button>
                <motion.span aria-hidden="true" animate={{ rotate: isCol ? -90 : 0 }} className="mt-0.5 shrink-0 text-slate-600"><Icon name="expand_more" /></motion.span>
              </div>

              <AnimatePresence initial={false}>
                {!isCol && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }} className="overflow-hidden">
                    <Reorder.Group axis="y" values={day.items} onReorder={(v) => onVisualReorder(day.day_number, v)} className={`relative ml-3.5 mt-4 space-y-3 border-l-2 border-dashed border-line pl-5 sm:pl-6 md:ml-2 ${regen === day.day_number ? "pointer-events-none opacity-50" : ""}`}>
                      {day.items.map((x, i) => (
                        <StopCard key={x.id} x={x} i={i} color={color} cur={cur} live={live} busy={busy || regen !== null} active={selected?.id === x.id} flash={flash === x.id} expanded={open === x.id}
                          findings={data.findings.filter((f) => f.item_id === x.id)}
                          onDragStart={() => { dragRef.current = { dayN: day.day_number, item: x, origIndex: i, latest: day.items }; }}
                          onDragEnd={commitDrag}
                          onSelect={() => setSel(x.id)} onToggle={() => setOpen(open === x.id ? null : x.id)} onRemove={() => remove(day.day_number, x)} />
                      ))}
                    </Reorder.Group>
                    {day.items.length === 0 && <p className="mt-4 rounded-xl border-2 border-dashed border-line p-6 text-center text-sm text-muted">Nothing planned. Add a place from the picks below.</p>}
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          );
        })}

        {/* PICKS from the destination's places API */}
        <Picks picks={picks} loading={!trip || places.loading} busy={busy || regen !== null} days={days} onAdd={add} cityName={trip?.destination.name ?? ""} live={live} />
        <LiveAttribution attribution={attribution} />
      </div>

      {/* RIGHT: a solid, stacked sticky column */}
      <aside aria-label="Map and plan checks" className="relative z-10 min-w-0 space-y-5 bg-canvas lg:sticky lg:top-20 lg:self-start">
        <div className="card overflow-hidden p-3">
          <div role="group" aria-label="Filter map by day" className="flex flex-wrap gap-1.5">
            {[{ label: "All Days", value: 0 }, ...days.map((d) => ({ label: `Day ${d.day_number}`, value: d.day_number }))].map((opt) => (
              <button key={opt.value} type="button" aria-pressed={filter === opt.value} onClick={() => setFilter(opt.value)} className={`relative min-h-[44px] rounded-full px-3.5 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral sm:min-h-[32px] sm:px-3 sm:py-1 ${filter === opt.value ? "text-white" : "text-body hover:bg-canvas"}`}>
                {filter === opt.value && <motion.span layoutId="mapfilter" className="absolute inset-0 rounded-full bg-slate" transition={{ type: "spring", stiffness: 400, damping: 30 }} />}
                <span className="relative">{opt.label}</span>
              </button>
            ))}
          </div>
          <div className="relative mt-3 h-72 overflow-hidden rounded-xl md:h-80">
            <TripMap ref={mapRef} pins={pins} selected={selected?.id} onSelect={scrollToStop} />
            {selected && (
              <AnimatePresence mode="wait">
                <motion.div key={selected.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} className="glass absolute inset-x-3 bottom-3 flex items-center gap-3 rounded-xl p-2 shadow-lg sm:right-14">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={placePhoto(selected.place.category)} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold capitalize text-mint">● Day {selected.day} • {selected.place.category}</p>
                    <p className="truncate text-sm font-bold">{selected.place.name}</p>
                    <p className="truncate text-[11px] text-slate-600">{fmtTime(selected.start_time)} – {fmtTime(selected.end_time)}</p>
                  </div>
                  <button type="button" onClick={() => focusStop(selected.id)} aria-label={`Focus ${selected.place.name}`} className="min-h-[44px] shrink-0 rounded-lg bg-coral-deep px-3 py-1.5 text-xs font-bold text-white hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep focus-visible:ring-offset-2 sm:min-h-[36px]">Focus</button>
                </motion.div>
              </AnimatePresence>
            )}
          </div>
        </div>

        <PlanChecks data={data} onRegenerate={regenerateDay} busyDay={regen} disabled={busy} onJump={(id) => { if (id) focusStop(id); }} />
      </aside>
    </div>
  );
}

function StopCard({ x, i, color, cur, live, busy, active, flash, expanded, findings, onDragStart, onDragEnd, onSelect, onToggle, onRemove }: {
  x: Item; i: number; color: string; cur: string; live: boolean; busy: boolean; active: boolean; flash: boolean; expanded: boolean; findings: Finding[];
  onDragStart: () => void; onDragEnd: () => void; onSelect: () => void; onToggle: () => void; onRemove: () => void;
}) {
  const controls = useDragControls();
  const leg = x.travel_from_previous;
  const canDrag = !x.is_locked && !busy;
  return (
    <Reorder.Item value={x} id={"stop-" + x.id} dragListener={false} dragControls={controls}
      onDragStart={() => { if (canDrag) onDragStart(); }} onDragEnd={onDragEnd}
      initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -40 }}
      whileDrag={{ scale: 1.02, boxShadow: "0 24px 40px -8px rgba(15,23,42,0.25)", zIndex: 30 }} className="relative list-none">
      {leg && i > 0 && (
        <p className={`mb-3 flex items-center gap-2 text-[12px] ${leg.mode === "local_transport" ? "rounded-xl bg-coral-wash/60 px-3 py-2 text-coral-deep" : "pl-1 text-muted"}`}>
          <Icon name={legIcon[leg.mode]} className="!text-[16px]" />{legText(leg)}
        </p>
      )}
      <motion.article tabIndex={0} aria-current={active ? "true" : undefined} data-flash={flash ? "true" : undefined} onClick={onSelect} onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); onSelect(); } }} whileHover={{ y: -2 }} layout="position"
        className={`card relative flex cursor-pointer flex-col gap-4 p-3 transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral sm:flex-row ${flash ? "bg-coral-wash ring-4 ring-coral" : active ? "ring-2 ring-coral/50" : ""}`}>
        <span aria-hidden="true" className="absolute -left-[30px] top-6 grid h-4 w-4 place-items-center rounded-full ring-4 ring-canvas sm:-left-[34px]" style={{ background: color }}>
          {active && <span className="absolute h-4 w-4 animate-ping rounded-full" style={{ background: color, opacity: 0.4 }} />}
        </span>
        <button type="button" disabled={!canDrag} onPointerDown={(e) => { if (canDrag) controls.start(e); }} onClick={(e) => e.stopPropagation()}
          className="absolute right-2 top-3 cursor-grab touch-none rounded p-1 text-slate-600 hover:bg-canvas hover:text-slate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-25 sm:top-1/2 sm:-translate-y-1/2" aria-label={x.is_locked ? "Locked stop cannot be reordered" : `Drag to reorder ${x.place.name}`}>
          <Icon name="drag_indicator" aria-hidden="true" />
        </button>
        <div className="group relative h-40 shrink-0 overflow-hidden rounded-xl sm:h-32 sm:w-44">
          <PlacePhoto place={x.place} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />
          <span className="absolute bottom-2 left-2 grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold text-white" style={{ background: color }}>{i + 1}</span>
          {x.must_visit && <span className="absolute left-2 top-2 rounded-md bg-slate/80 px-1.5 py-0.5 text-[10px] font-bold text-white backdrop-blur">★ Must visit</span>}
          {x.is_locked && <span aria-label="Locked stop" className="glass absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full text-slate"><Icon name="lock" className="!text-[14px]" aria-hidden="true" /></span>}
        </div>
        <div className="min-w-0 flex-1 pr-7 sm:pr-6">
          <div className="flex items-start justify-between gap-2">
            <p className="label text-coral-deep">{fmtTime(x.start_time)} • {x.slot_type === "meal" ? "Meal" : x.place.category}</p>
            <span className="flex flex-wrap justify-end gap-1">
              <SourceBadge live={live} />
              {x.place.hours_label === "curated" ? <span className="badge-mint">Hours checked</span> : x.place.hours_label === "unavailable" ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">Hours unknown</span> : null}
            </span>
          </div>
          <h3 className="mt-1 font-semibold">{x.place.name}</h3>
          {x.note && <p className={`mt-1 text-[13px] leading-5 text-body ${expanded ? "" : "line-clamp-2"}`}>{x.note_origin === "ai" && <Icon name="auto_awesome" className="!text-[13px] text-coral" />} {x.note}</p>}
          {findings.map((f) => (
            <p key={f.id} className={`mt-2 flex gap-1.5 rounded-lg p-2 text-[12px] leading-4 ${sevCls[f.severity]}`}><Icon name={sevIcon[f.severity]} className="!text-[14px]" />{f.message}</p>
          ))}
          <AnimatePresence>
            {expanded && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px]">
                  <div className="rounded-lg bg-canvas p-2"><Icon name="schedule" className="text-coral" /><p className="mt-1 font-semibold">{x.duration_min} min</p></div>
                  <div className="rounded-lg bg-canvas p-2"><Icon name={categoryIcon[x.place.category] ?? "place"} className="text-coral" /><p className="mt-1 font-semibold capitalize">{x.place.category}</p></div>
                  <div className="rounded-lg bg-canvas p-2"><Icon name="sell" className="text-coral" /><p className="mt-1 font-semibold capitalize">{!x.cost || x.cost.label === "unavailable" ? "Price unknown" : x.cost.label}</p></div>
                </div>
                <Citations sources={x.sources} />
              </motion.div>
            )}
          </AnimatePresence>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-body">
            <span>{fmtTime(x.start_time)} – {fmtTime(x.end_time)}</span>
            {!x.cost || x.cost.label === "unavailable" ? <PriceUnknown /> : <span>{priceText(x.cost.min, x.cost.max, x.cost.currency || cur, live)}{!live && x.cost.label === "estimate" ? " (est.)" : ""}</span>}
            <span className="ml-auto flex items-center gap-1">
              <button type="button" aria-expanded={expanded} onClick={(e) => { e.stopPropagation(); onToggle(); }} className="min-h-[44px] rounded-md bg-sky px-3 py-1 text-[11px] font-semibold text-slate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral sm:min-h-[30px] sm:px-2">{expanded ? "Less" : "Details"}</button>
              <button type="button" onClick={(e) => { e.stopPropagation(); onRemove(); }} disabled={x.is_locked || busy} className="grid min-h-[44px] min-w-[44px] place-items-center rounded-md p-1 text-slate-600 hover:bg-coral-wash hover:text-coral-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral disabled:opacity-30 sm:min-h-[30px] sm:min-w-[30px]" aria-label={`Remove ${x.place.name}`}><Icon name="delete" className="!text-[16px]" aria-hidden="true" /></button>
            </span>
          </div>
        </div>
      </motion.article>
    </Reorder.Item>
  );
}

function PlanChecks({ data, onRegenerate, busyDay, disabled, onJump }: { data: It; onRegenerate: (d: number) => void; busyDay: number | null; disabled: boolean; onJump: (itemId: string | null) => void }) {
  const counts = { error: 0, warning: 0, info: 0 };
  data.findings.forEach((f) => counts[f.severity]++);
  const ok = counts.error === 0 && counts.warning === 0;
  return (
    <div className="card p-4">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className={`relative grid h-9 w-9 shrink-0 place-items-center rounded-xl ${ok ? "bg-mint-wash text-[#047857]" : "bg-coral-wash text-coral-deep"}`}><Icon name={ok ? "verified" : "fact_check"} />
          <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-mint" /></span>
        <div className="flex-1"><p className="font-semibold">Plan checks</p><p className="text-[11px] text-slate-600">Validated by the server on every change</p></div>
        <span className="rounded-full bg-sky px-2 py-1 text-[10px] font-semibold text-body">Rev {data.plan_revision}</span>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        {(["error", "warning", "info"] as const).map((s) => (
          <div key={s} className={`rounded-xl p-2 ${sevCls[s]}`}><p className="text-lg font-extrabold">{counts[s]}</p><p className="text-[10px] font-bold uppercase">{s}s</p></div>
        ))}
      </div>
      <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
        <AnimatePresence initial={false}>
          {data.findings.length === 0 && <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-xl bg-mint-wash p-3 text-[13px] text-[#047857]">Everything checks out. No problems found.</motion.p>}
          {data.findings.map((f) => (
            <motion.button key={f.id} type="button" layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} onClick={() => onJump(f.item_id)}
              className={`flex w-full gap-2 rounded-xl p-2.5 text-left text-[12px] leading-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral ${sevCls[f.severity]}`}>
              <Icon name={sevIcon[f.severity]} className="!text-[15px]" aria-hidden="true" />
              <span className="flex-1">{f.day_number ? <b>Day {f.day_number}: </b> : null}{f.message}{f.suggested_fix && <span className="mt-1 block">Fix: {f.suggested_fix}</span>}</span>
            </motion.button>
          ))}
        </AnimatePresence>
      </div>
      <div className="mt-4 border-t border-hair pt-3">
        <p className="label mb-2 text-slate-600">AI tools</p>
        <div className="flex flex-wrap gap-2">
          {data.days.map((d) => (
            <motion.button type="button" whileTap={{ scale: 0.95 }} key={d.day_number} disabled={busyDay !== null || disabled} onClick={() => onRegenerate(d.day_number)} className="chip min-h-[44px] hover:border-coral disabled:opacity-50 sm:min-h-[30px]">
              {busyDay === d.day_number ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-coral/30 border-t-coral" /> : <Icon name="autorenew" className="!text-[14px] text-coral-deep" aria-hidden="true" />}Redo Day {d.day_number}
            </motion.button>
          ))}
        </div>
      </div>
    </div>
  );
}

function Picks({ picks, loading, busy, days, onAdd, cityName, live }: { picks: Place[]; loading: boolean; busy: boolean; days: Day[]; onAdd: (day: number, p: Place) => void; cityName: string; live: boolean }) {
  const row = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState(1);
  const activeTarget = days.some((d) => d.day_number === target) ? target : (days[0]?.day_number ?? 1);
  const scroll = (dir: number) => row.current?.scrollBy({ left: dir * 300, behavior: "smooth" });
  if (!loading && picks.length === 0) return null;
  return (
    <section aria-label={`Recommended places in ${cityName || "destination"}`} className="min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label flex items-center gap-1 text-coral-deep"><Icon name={live ? "public" : "auto_awesome"} className="!text-[14px]" aria-hidden="true" />{live ? "More places from OpenStreetMap" : "Curated places not in your plan"}</p>
          <h2 className="mt-1 text-xl font-bold">More to see in {cityName}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {days.length > 0 && (
            <>
              <span className="text-xs font-medium text-slate-600">Add to</span>
              <select aria-label="Day to add picks to" value={activeTarget} onChange={(e) => setTarget(+e.target.value)} className="input !h-11 !w-28 !text-xs sm:!h-9">{days.map((d) => <option key={d.day_number} value={d.day_number}>Day {d.day_number}</option>)}</select>
            </>
          )}
          <motion.button type="button" whileTap={{ scale: 0.9 }} onClick={() => scroll(-1)} className="grid h-11 w-11 place-items-center rounded-full border border-line bg-white hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral" aria-label="Previous"><Icon name="chevron_left" /></motion.button>
          <motion.button type="button" whileTap={{ scale: 0.9 }} onClick={() => scroll(1)} className="grid h-11 w-11 place-items-center rounded-full border border-line bg-white hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral" aria-label="Next"><Icon name="chevron_right" /></motion.button>
        </div>
      </div>
      <div ref={row} tabIndex={0} aria-label={`${live ? "OpenStreetMap" : "Curated"} places carousel`} className="no-scrollbar mt-4 flex snap-x gap-4 overflow-x-auto pb-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral">
        {loading && [0, 1, 2, 3].map((i) => <div key={i} className="h-64 w-64 shrink-0 animate-pulse rounded-2xl bg-line/60" />)}
        {picks.map((p, i) => (
          <motion.article key={p.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: (i % 4) * 0.06 }}
            whileHover={{ y: -6 }} className="card w-64 shrink-0 snap-start overflow-hidden">
            <div className="group relative h-36 overflow-hidden">
              <PlacePhoto place={p} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />
              <span className="absolute left-2 top-2 rounded-md bg-coral-deep px-2 py-0.5 text-[10px] font-bold capitalize text-white">{p.category}</span>
              {p.verification_status === "curated_checked" && <span className="badge-mint absolute right-2 top-2 !bg-white">✓ Curated</span>}
            </div>
            <div className="p-4">
              <p className="font-semibold leading-snug text-slate">{p.name}</p>
              <p className="mt-1 line-clamp-1 text-[11px] text-slate-600">{p.tags.slice(0, 3).join(" • ") || " "}</p>
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="text-xs text-body">{!p.price || p.price_label === "unavailable" || p.price.label === "unavailable" ? "Price unknown" : priceText(p.price.min, p.price.max, p.price.currency, p.verification_status === "imported_osm")} • {p.typical_duration_min}m</span>
                {days.length > 0 && (
                  <motion.button type="button" whileTap={{ scale: 0.9 }} disabled={busy} onClick={() => onAdd(activeTarget, p)} className="flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg border border-line px-3 py-1 text-[11px] font-semibold text-coral-deep hover:bg-coral-wash disabled:opacity-40 sm:min-h-[30px] sm:px-2">
                    <Icon name="add" className="!text-[14px]" />Day {activeTarget}
                  </motion.button>
                )}
              </div>
            </div>
          </motion.article>
        ))}
      </div>
    </section>
  );
}
