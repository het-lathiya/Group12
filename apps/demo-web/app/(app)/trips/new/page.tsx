"use client";

import { AnimatePresence, motion } from "motion/react";
import { Suspense, useCallback, useId, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useToast } from "@/components/fx";
import { ErrorBox, FullPageSpinner, Skeleton } from "@/components/states";
import { CitySearch } from "@/components/anycity";
import { anyCityOn } from "@/lib/flags";
import { Icon } from "@/components/ui";
import { addLocalDays, api, destinationPhoto, formatApiError, localIsoDate, money, type LiveDestination, type Preferences, type Trip } from "@/lib/api";
import { useLoad } from "@/lib/session";
import { MAX_MUST_VISIT, MustVisitPicker, type MustVisit } from "./must-visit";

const interests = [["photo_camera", "Sights", "sight"], ["museum", "Museums", "museum"], ["forest", "Nature", "nature"], ["restaurant", "Food", "food"], ["shopping_bag", "Shopping", "shopping"], ["theater_comedy", "Entertainment", "entertainment"], ["temple_hindu", "Religious", "religious"], ["hiking", "Activities", "activity"]];
const paces = [["self_improvement", "Relaxed", "relaxed", "Fewer stops, more breaks"], ["balance", "Balanced", "balanced", "A steady day"], ["bolt", "Busy", "busy", "See as much as possible"]];
const who = [["person", "Solo", 1, 0], ["favorite", "Couple", 2, 0], ["family_restroom", "Family", 2, 2], ["groups", "Friends", 4, 0]] as const;
const transports = [["directions_walk", "Walking", "walking"], ["directions_bus", "Local transport", "local_transport"], ["local_taxi", "Car", "car"]];
const priorities = [["savings", "Saving", "saving"], ["balance", "Balanced", "balanced"], ["diamond", "Comfort", "comfort"]] as const;
const stepNames = ["Where", "When & who", "Your vibe", "Review"];
const effectText = { filter: "Filters places", rank: "Ranks places", note: "Note only" } as const;
const fieldText: Record<string, string> = { interests: "Interests", pace: "Pace", budget_priority: "Budget priority", transport_pref: "Transport", accommodation_type: "Accommodation", step_free_required: "Step-free access", notes: "Notes", must_visit_place_ids: "Must-visit places" };
const autoTitle = (days: number, city: string) => `${days} day${days === 1 ? "" : "s"} in ${city}`;

type Draft = { trip: Trip; preferences: Preferences };

function parseLocalDays(start: string, end: string): number {
  if (!start || !end) return 0;
  const [sy, sm, sd] = start.split("-").map(Number);
  const [ey, em, ed] = end.split("-").map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) return 0;
  const diff = Math.round((Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)) / 864e5) + 1;
  return Number.isFinite(diff) ? Math.max(0, diff) : 0;
}

function matchGroup(a: number, c: number): string {
  return who.find(([, , wa, wc]) => wa === a && wc === c)?.[1] ?? "";
}

function budgetBounds(currency: string) {
  if (currency === "INR") return { min: 5000, max: 200000, step: 1000, defaultVal: 30000, savingMax: 20000, balancedMax: 60000 };
  return { min: 100, max: 5000, step: 50, defaultVal: 600, savingMax: 400, balancedMax: 1500 };
}

export default function NewTripPage() { return <Suspense><TripForm /></Suspense>; }

/** /trips/new/?draft=<id> reopens a saved draft (FR-013). */
function TripForm() {
  const draftId = useSearchParams().get("draft") ?? "";
  const draft = useLoad(draftId ? async (): Promise<Draft> => {
    const [trip, preferences] = await Promise.all([api.trip(draftId), api.preferences(draftId)]);
    return { trip, preferences };
  } : null, [draftId]);
  if (draft.error) return <main id="main-content" className="mx-auto max-w-3xl px-4 py-8 md:px-6"><ErrorBox error={draft.error} onRetry={draft.reload} /></main>;
  if (draftId && !draft.data) return <FullPageSpinner text="Opening your draft…" />;
  return <NewTrip key={draftId} draft={draft.data} />;
}

function NewTrip({ draft }: { draft?: Draft }) {
  const saved = draft?.preferences.saved ? draft.preferences : undefined;
  const router = useRouter();
  const toast = useToast();
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  // From a landing card or chip: ?city=<city>&note=<rest>.
  const city = params.get("city")?.trim() ?? "";
  const note = params.get("note") ?? "";
  const searchId = useId();
  const notesId = useId();
  const startId = useId();
  const endId = useId();
  const budgetCheckId = useId();
  const dests = useLoad(() => api.destinations(), []);
  // A draft reopens on its dates, so dates that have since passed are caught first.
  const [step, setStep] = useState(draft ? 1 : 0);
  const [dir, setDir] = useState(1);
  const [destId, setDestId] = useState(draft?.trip.destination_id ?? "");
  const [liveDest, setLiveDest] = useState<LiveDestination | null>(null);
  const [search, setSearch] = useState("");
  const [notes, setNotes] = useState(saved?.notes ?? (note || q));
  const today = localIsoDate();
  const [start, setStart] = useState(() => draft?.trip.start_date ?? addLocalDays(localIsoDate(), 14));
  const [end, setEnd] = useState(() => draft?.trip.end_date ?? addLocalDays(localIsoDate(), 16));
  const [adults, setAdults] = useState(draft?.trip.adults ?? 2);
  const [children, setChildren] = useState(draft?.trip.children ?? 0);
  const [group, setGroup] = useState(() => matchGroup(adults, children));
  const [budgetOverride, setBudgetOverride] = useState<{ currency: string; value: number } | null>(
    draft?.trip.budget ? { currency: draft.trip.budget.currency, value: Number(draft.trip.budget.amount) } : null,
  );
  const [useBudget, setUseBudget] = useState(!saved || draft?.trip.budget != null);
  const [manualPriority, setManualPriority] = useState(saved?.budget_priority ?? "balanced");
  const [picked, setPicked] = useState<string[]>(saved?.interests ?? ["sight", "food"]);
  const [pace, setPace] = useState(saved?.pace ?? "balanced");
  const [transport, setTransport] = useState(saved?.transport_pref ?? "local_transport");
  const [accommodation, setAccommodation] = useState(draft?.preferences.accommodation_type ?? "any");
  const [stepFree, setStepFree] = useState(saved?.step_free_required ?? false);
  const [mustVisitChoice, setMustVisitChoice] = useState<{ destId: string; places: MustVisit[] }>({ destId: draft?.trip.destination_id ?? "", places: draft?.preferences.must_visit_places ?? [] });
  const [effects, setEffects] = useState<Preferences["effects"]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const savedTripId = useRef(draft?.trip.id ?? null);
  // The budget is sent only once the traveller has seen that step; before then it is just a default.
  const budgetSeen = useRef(!!saved || draft?.trip.budget != null);

  const list = useMemo(() => dests.data ?? [], [dests.data]);
  const guessedDestId = useMemo(() => {
    if (!list.length) return "";
    if (city) {
      const name = city.split(",")[0].trim().toLowerCase();
      return list.find((d) => d.name.toLowerCase() === name)?.id ?? "";
    }
    if (!q) return "";
    return list.find((d) => q.toLowerCase().includes(d.name.toLowerCase()))?.id ?? "";
  }, [list, q, city]);
  // A city with no curated match goes to the any-city search, once the curated list is known.
  const cityQuery = city && dests.data && !guessedDestId ? city : "";

  const effectiveDestId = destId || guessedDestId;
  // A completed live city (any-city mode) is a destination too; its currency comes from the API (IMD-128).
  const dest = list.find((d) => d.id === effectiveDestId)
    ?? (liveDest && liveDest.destination_id === effectiveDestId ? { id: liveDest.destination_id, name: liveDest.name, currency: liveDest.currency } : undefined)
    ?? (draft?.trip.destination_id === effectiveDestId ? draft.trip.destination : undefined);
  const mustVisits = mustVisitChoice.destId === effectiveDestId ? mustVisitChoice.places : [];
  const onLiveReady = useCallback((live: LiveDestination) => { setLiveDest(live); setDestId(live.destination_id); }, []);
  const currency = dest?.currency ?? "INR";
  const bounds = budgetBounds(currency);
  const budget = budgetOverride && budgetOverride.currency === currency ? budgetOverride.value : bounds.defaultVal;

  const days = parseLocalDays(start, end);
  const dateError = !start || !end
    ? "Pick both a start and end date."
    : start < today
      ? "Start date cannot be in the past."
      : end < start
        ? "End date must be on or after the start date."
        : days > 14
          ? "Trips can be at most 14 days."
          : null;

  const priority = useBudget
    ? (budget < bounds.savingMax ? "saving" : budget < bounds.balancedMax ? "balanced" : "comfort")
    : manualPriority;

  const can = !busy && [!!effectiveDestId, !!dest && !dateError && days >= 1 && days <= 14 && adults >= 1, !!dest && picked.length > 0, true][step];
  const go = (n: number) => {
    setErr(null);
    setDir(n > step ? 1 : -1);
    setStep(n);
  };
  const toggle = (s: string) => setPicked((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]));
  const matches = list.filter((d) => (d.name + (d.region ?? "")).toLowerCase().includes(search.toLowerCase()));

  const updateCounts = (nextAdults: number, nextChildren: number) => {
    setAdults(nextAdults);
    setChildren(nextChildren);
    setGroup(matchGroup(nextAdults, nextChildren));
  };

  /** Dates save the draft trip; the vibe step adds its budget and preferences (FR-013). */
  const next = async () => {
    if (step === 0) return go(1);
    if (!dest) return;
    setBusy(true); setErr(null);
    try {
      if (step === 2) budgetSeen.current = true;
      const keepTitle = draft && draft.trip.title !== autoTitle(draft.trip.num_days, draft.trip.destination.name);
      const body = {
        title: keepTitle ? draft.trip.title : autoTitle(days, dest.name),
        destination_id: dest.id, start_date: start, end_date: end, adults, children,
        budget: budgetSeen.current && useBudget ? { amount: budget.toFixed(2), currency } : null,
        group_needs: [...(draft?.trip.group_needs ?? []).filter((need) => need !== "children"), ...(children > 0 ? ["children"] : [])],
      };
      const trip = savedTripId.current ? await api.updateTrip(savedTripId.current, body) : await api.createTrip(body);
      savedTripId.current = trip.id;
      if (step === 2) {
        const preferences = await api.savePreferences(trip.id, {
          interests: picked, pace, budget_priority: priority, transport_pref: transport,
          accommodation_type: accommodation, step_free_required: stepFree,
          notes: notes.trim() || null, must_visit_place_ids: mustVisits.map((p) => p.id),
        });
        setEffects(preferences.effects);
      }
      go(step + 1);
    } catch (e) {
      setErr(formatApiError(e));
    } finally {
      setBusy(false);
    }
  };

  const generate = () => {
    if (!savedTripId.current) return;
    setBusy(true);
    toast({ text: "Trip saved. Building your itinerary…", icon: "flight_takeoff" });
    router.push(`/trips/${savedTripId.current}/generate/?start=1`);
  };

  return (
    <main id="main-content" className="mx-auto max-w-3xl px-4 py-8 md:px-6">
      <p className="label text-coral" aria-hidden="true">New trip</p>
      <h1 className="mt-1 text-[32px] font-extrabold leading-10 tracking-tight">Let&apos;s plan something great</h1>

      <nav className="mt-6 flex items-center gap-2" aria-label="Trip wizard steps">
        {stepNames.map((n, i) => (
          <button key={n} type="button" aria-current={i === step ? "step" : undefined} disabled={busy || i >= step} onClick={() => i < step && !busy && go(i)} className="flex flex-1 flex-col gap-1.5 text-left disabled:cursor-default">
            <div className="h-1.5 overflow-hidden rounded-full bg-line">
              <motion.div className="h-full bg-coral" initial={false} animate={{ width: i <= step ? "100%" : "0%" }} transition={{ duration: 0.4 }} />
            </div>
            <span className={`text-[11px] font-bold ${i === step ? "text-coral" : i < step ? "text-slate" : "text-muted"}`}>{i < step ? "✓ " : ""}{n}</span>
          </button>
        ))}
      </nav>

      <div className="relative mt-6" inert={busy}>
        <AnimatePresence mode="wait" custom={dir}>
          <motion.section key={step} custom={dir} initial={{ opacity: 0, x: dir * 60 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -60 }} transition={{ duration: 0.3 }} className="card p-6" aria-label={stepNames[step]}>
            {step === 0 && (
              <div className="space-y-5">
                <h2 className="text-xl font-bold">Where do you want to go?</h2>
                <div className="relative"><Icon name="search" className="absolute left-4 top-3.5 text-coral" />
                  <input id={searchId} autoFocus value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search destinations" aria-label="Search curated destinations" aria-controls="dest-grid" autoComplete="off" className="input pl-11 !text-base" /></div>
                {dests.error ? <ErrorBox error={dests.error} onRetry={dests.reload} /> : dests.loading ? (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28" />)}</div>
                ) : (
                  <div id="dest-grid" role="group" aria-label="Destination options" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {matches.map((d) => (
                      <motion.button whileHover={{ y: -4 }} whileTap={{ scale: 0.95 }} key={d.id} type="button" aria-pressed={effectiveDestId === d.id} onClick={() => setDestId(d.id)}
                        className={`relative overflow-hidden rounded-xl text-left ring-offset-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral ${effectiveDestId === d.id ? "ring-2 ring-coral" : ""}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={destinationPhoto(d.name)} alt="" className="h-28 w-full object-cover" />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate/85 to-transparent" />
                        <span className="absolute bottom-2 left-3 text-white"><b className="block text-sm">{d.name}</b><span className="text-[11px] opacity-80">{d.region ?? d.country_code}{d.is_sample ? " • sample" : ""}</span></span>
                        {effectiveDestId === d.id && <motion.span layoutId="destcheck" className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-coral text-white"><Icon name="check" className="!text-[16px]" /></motion.span>}
                      </motion.button>
                    ))}
                    {matches.length === 0 && <p role="status" className="col-span-full text-sm text-muted">No destination matches “{search}”. Available: {list.map((d) => d.name).join(", ")}.</p>}
                  </div>
                )}
                {cityQuery && !anyCityOn() && <p role="status" className="rounded-xl bg-coral-wash p-3 text-sm text-coral-deep">“{cityQuery}” is not one of our curated destinations, and searching any city is switched off. Choose a destination above.</p>}
                <CitySearch key={cityQuery} autoQuery={cityQuery} onReady={onLiveReady} onPickCurated={setDestId} />
                <div>
                  <label htmlFor={notesId} className="block"><span className="label text-muted">Anything the AI should know? (optional)</span></label>
                  <textarea id={notesId} name="notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={500} placeholder="e.g. We love old forts and street food, no early mornings" className="input mt-1.5 !h-auto py-3" />
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-6">
                <h2 className="text-xl font-bold">When, and who&apos;s coming?</h2>
                <div className="grid gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
                  <div>
                    <label htmlFor={startId}><span className="label text-muted">Start</span></label>
                    <input id={startId} type="date" value={start} min={today} onChange={(e) => { const v = e.target.value; setStart(v); if (v && end && v > end) setEnd(v); }} className="input mt-1.5" />
                  </div>
                  <motion.span key={days} initial={{ scale: 0.6 }} animate={{ scale: 1 }} role="status" aria-live="polite" aria-label={days > 0 ? `${days} day${days === 1 ? "" : "s"} selected` : "No days selected"} className={`mb-2 self-center justify-self-center rounded-full px-3 py-1 text-xs font-bold ${dateError ? "bg-coral text-white" : "bg-coral-wash text-coral"}`}>{days > 0 ? `${days} day${days === 1 ? "" : "s"}` : "—"}</motion.span>
                  <div>
                    <label htmlFor={endId}><span className="label text-muted">End</span></label>
                    <input id={endId} type="date" value={end} min={start || today} onChange={(e) => setEnd(e.target.value)} className="input mt-1.5" />
                  </div>
                </div>
                {dateError && <p role="alert" className="text-xs text-coral">{dateError}</p>}
                <div role="group" aria-label="Travel group" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {who.map(([ic, l, a, c]) => (
                    <motion.button whileTap={{ scale: 0.95 }} key={l} type="button" aria-pressed={group === l} onClick={() => { setGroup(l); setAdults(a); setChildren(c); }}
                      className={`flex flex-col items-center gap-2 rounded-xl border p-4 transition ${group === l ? "border-coral bg-coral-wash text-coral" : "border-line hover:bg-canvas"}`}>
                      <Icon name={ic} className="!text-[26px]" /><span className="text-sm font-semibold">{l}</span>
                    </motion.button>
                  ))}
                </div>
                <div className="flex items-center justify-between rounded-xl bg-canvas p-3">
                  <span id="counter-label-Adults" className="text-sm font-semibold">Adults</span>
                  <div className="flex items-center gap-3" role="group" aria-labelledby="counter-label-Adults">
                    <motion.button whileTap={{ scale: 0.85 }} type="button" onClick={() => updateCounts(Math.max(1, adults - 1), children)} className="grid h-11 w-11 place-items-center rounded-full bg-white shadow-sm" aria-label="Fewer Adults"><Icon name="remove" /></motion.button>
                    <motion.span key={adults} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} aria-live="polite" aria-atomic="true" className="w-6 text-center text-lg font-bold">{adults}</motion.span>
                    <motion.button whileTap={{ scale: 0.85 }} type="button" onClick={() => updateCounts(Math.min(20, adults + 1), children)} className="grid h-11 w-11 place-items-center rounded-full bg-white shadow-sm" aria-label="More Adults"><Icon name="add" /></motion.button>
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-canvas p-3">
                  <span id="counter-label-Children" className="text-sm font-semibold">Children</span>
                  <div className="flex items-center gap-3" role="group" aria-labelledby="counter-label-Children">
                    <motion.button whileTap={{ scale: 0.85 }} type="button" onClick={() => updateCounts(adults, Math.max(0, children - 1))} className="grid h-11 w-11 place-items-center rounded-full bg-white shadow-sm" aria-label="Fewer Children"><Icon name="remove" /></motion.button>
                    <motion.span key={children} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} aria-live="polite" aria-atomic="true" className="w-6 text-center text-lg font-bold">{children}</motion.span>
                    <motion.button whileTap={{ scale: 0.85 }} type="button" onClick={() => updateCounts(adults, Math.min(20, children + 1))} className="grid h-11 w-11 place-items-center rounded-full bg-white shadow-sm" aria-label="More Children"><Icon name="add" /></motion.button>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-6">
                <h2 className="text-xl font-bold">What&apos;s your vibe?</h2>
                <div role="group" aria-label="Interests" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {interests.map(([ic, l, v]) => {
                    const on = picked.includes(v);
                    return (
                      <motion.button whileTap={{ scale: 0.93 }} key={v} type="button" aria-pressed={on} onClick={() => toggle(v)} animate={{ scale: on ? 1.02 : 1 }}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold transition ${on ? "border-slate bg-slate text-white" : "border-line hover:bg-canvas"}`}>
                        <Icon name={ic} className={on ? "text-coral" : "text-muted"} />{l}
                      </motion.button>
                    );
                  })}
                </div>
                <div>
                  <div className="flex items-end justify-between">
                    <label htmlFor={budgetCheckId} className="flex items-center gap-2 text-sm font-semibold"><input id={budgetCheckId} type="checkbox" checked={useBudget} onChange={(e) => setUseBudget(e.target.checked)} className="accent-coral" />Set a total budget</label>
                    {useBudget && <span><motion.b key={priority} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="badge-mint mr-2 capitalize">{priority}</motion.b><b className="text-xl">{money(budget, currency)}</b></span>}
                  </div>
                  {useBudget ? (
                    <>
                      <input type="range" min={bounds.min} max={bounds.max} step={bounds.step} value={budget} onChange={(e) => setBudgetOverride({ currency, value: +e.target.value })} className="mt-3 w-full accent-coral" aria-label="Budget" aria-valuemin={bounds.min} aria-valuemax={bounds.max} aria-valuenow={budget} aria-valuetext={money(budget, currency)} />
                      <p className="mt-1 text-xs text-muted">≈ {money(Math.round(budget / Math.max(1, adults + children) / Math.max(1, days)), currency)} per person per day</p>
                    </>
                  ) : (
                    <div role="group" aria-label="Budget priority" className="mt-3 flex flex-wrap gap-2">
                      {priorities.map(([ic, l, v]) => (
                        <button key={v} type="button" aria-pressed={manualPriority === v} onClick={() => setManualPriority(v)} className={`chip min-h-[44px] sm:min-h-0 ${manualPriority === v ? "chip-active" : ""}`}>
                          <Icon name={ic} className="!text-[14px]" />{l}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div role="group" aria-label="Travel pace" className="grid gap-3 sm:grid-cols-3">
                  {paces.map(([ic, l, v, d]) => (
                    <motion.button whileTap={{ scale: 0.96 }} key={v} type="button" aria-pressed={pace === v} onClick={() => setPace(v)} className={`rounded-xl border p-4 text-left transition ${pace === v ? "border-coral bg-coral-wash" : "border-line hover:bg-canvas"}`}>
                      <Icon name={ic} className={pace === v ? "text-coral" : "text-muted"} /><p className="mt-1 font-semibold">{l}</p><p className="text-xs text-muted">{d}</p>
                    </motion.button>
                  ))}
                </div>
                <div role="group" aria-label="Transport preference" className="flex flex-wrap gap-2">
                  {transports.map(([ic, l, v]) => (
                    <button key={v} type="button" aria-pressed={transport === v} onClick={() => setTransport(v)} className={`chip min-h-[44px] sm:min-h-0 ${transport === v ? "chip-active" : ""}`}><Icon name={ic} className="!text-[14px]" />{l}</button>
                  ))}
                </div>
                <label className="block text-sm font-semibold">Accommodation
                  <select value={accommodation} onChange={(e) => setAccommodation(e.target.value)} className="input mt-1.5"><option value="any">Any</option><option value="budget">Budget</option><option value="mid_range">Mid-range</option><option value="premium">Premium</option></select>
                </label>
                <label className="flex min-h-[44px] items-start gap-2 text-sm font-semibold">
                  <input type="checkbox" checked={stepFree} onChange={(e) => setStepFree(e.target.checked)} className="mt-0.5 accent-coral" />
                  <span>Step-free access needed<span className="block text-xs font-normal text-body">Only places confirmed as step-free are suggested. Places you mark as must-visit stay in, with a warning if needed.</span></span>
                </label>
                {effectiveDestId && <MustVisitPicker destinationId={effectiveDestId} selected={mustVisits} onChange={(places) => setMustVisitChoice({ destId: effectiveDestId, places })} />}
              </div>
            )}

            {step === 3 && dest && (
              <div className="space-y-5">
                <h2 className="text-xl font-bold">Looks good?</h2>
                <div className="relative h-40 overflow-hidden rounded-xl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={destinationPhoto(dest.name)} alt="" className="h-full w-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate/80 to-transparent" />
                  <p className="absolute bottom-3 left-4 text-2xl font-extrabold text-white">{dest.name}</p>
                </div>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  {[["calendar_month", "Dates", `${start} → ${end} (${days}d)`], ["group", "Who", `${adults} adult${adults > 1 ? "s" : ""}${children ? `, ${children} child${children > 1 ? "ren" : ""}` : ""}`], ["payments", "Budget", useBudget ? `${money(budget, currency)} • ${priority}` : `Not set • ${priority}`], ["speed", "Pace", pace], ["accessible", "Step-free access", stepFree ? "Needed" : "Not needed"], ["star", `Must-visit (${mustVisits.length} of ${MAX_MUST_VISIT})`, mustVisits.map((p) => p.name).join(", ") || "None"]].map(([ic, k, v], i) => (
                    <motion.div key={k} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }} className="rounded-xl bg-canvas p-3">
                      <dt className="flex items-center gap-1 text-xs text-muted"><Icon name={ic} className="!text-[14px] text-coral" />{k}</dt><dd className="mt-0.5 font-semibold capitalize">{v}</dd>
                    </motion.div>
                  ))}
                </dl>
                <div className="flex flex-wrap gap-2">{picked.map((p) => <span key={p} className="chip chip-active capitalize">{p}</span>)}</div>
                {effects.length > 0 && (
                  <section aria-labelledby="effects-heading">
                    <h3 id="effects-heading" className="text-sm font-semibold">How your choices are used</h3>
                    <ul className="mt-2 space-y-1 text-xs text-body">{effects.map((x) => <li key={x.field}><b>{fieldText[x.field] ?? x.field}:</b> {effectText[x.effect]}</li>)}</ul>
                  </section>
                )}
              </div>
            )}
          </motion.section>
        </AnimatePresence>
      </div>

      {err && <p role="alert" className="mt-4 rounded-xl bg-coral-wash p-3 text-sm text-coral-deep">{err}</p>}

      <div className="mt-5 flex items-center justify-between">
        <button type="button" onClick={() => go(step - 1)} disabled={step === 0 || busy} className="btn-soft min-h-[44px] disabled:opacity-0"><Icon name="arrow_back" className="!text-[16px]" />Back</button>
        {step < 3 ? (
          <motion.button whileTap={{ scale: 0.96 }} type="button" disabled={!can} aria-busy={busy} onClick={next} className="btn-dark min-h-[44px] disabled:opacity-40">{busy ? "Saving…" : "Continue"}<Icon name="arrow_forward" className="!text-[16px]" /></motion.button>
        ) : (
          <motion.button whileHover={{ scale: busy ? 1 : 1.03 }} whileTap={{ scale: 0.96 }} type="button" disabled={busy} onClick={generate} aria-busy={busy} className="btn-primary !px-6 !py-3 disabled:opacity-70">
            {busy ? <><motion.span animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }} className="block h-4 w-4 rounded-full border-2 border-white/40 border-t-white" />Opening…</> : <><Icon name="auto_awesome" />Create & generate</>}
          </motion.button>
        )}
      </div>
    </main>
  );
}
