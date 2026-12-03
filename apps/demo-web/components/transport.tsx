"use client";

// Getting there: intercity fares to the trip's destination (Yaanmitra, through our API only).
// Every price, label and time is the API's; the browser never calls Yaanmitra and computes nothing.
import { useState } from "react";
import { useToast } from "@/components/fx";
import { ErrorBox } from "@/components/states";
import { Icon } from "@/components/ui";
import { api, formatApiError, money, type CostSummary, type FareLabel, type IntercityChoice, type TransportOption, type TransportSearch } from "@/lib/api";

const modeIcon: Record<string, string> = { flight: "flight", train: "train", bus: "directions_bus", cab: "local_taxi", selfdrive: "directions_car", bike: "two_wheeler", rideshare: "group", mixed: "commute" };
const modeName: Record<string, string> = { flight: "Flights", train: "Trains", bus: "Buses", cab: "Outstation cabs", selfdrive: "Self-drive cars", bike: "Bikes", rideshare: "Rideshares", mixed: "Mixed" };

export function FareBadge({ fare }: { fare: FareLabel }) {
  return fare === "listed"
    ? <span className="badge-mint" title="As the travel site lists it for this date. Not a quote.">Listed fare</span>
    : <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800" title="Indicative: another day's fare or a route-level price.">Estimate</span>;
}

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "unknown");
const clock = (local: string) => local.slice(11, 16);
const hours = (min: number) => `${Math.floor(min / 60)} h ${min % 60} min`;

function Freshness({ r }: { r: TransportSearch }) {
  if (r.data === "none") return null;
  const kind = r.data === "live" ? "Searched now" : "Stored result (at most 48 h old)";
  return <p className="text-[12px] text-slate-600">{kind} · read {when(r.read_at)} · received {when(r.retrieved_at)}</p>;
}

function OptionRow({ o, passengers, busy, onUse }: { o: TransportOption; passengers: number; busy: boolean; onUse: () => void }) {
  const per = o.price_per === "vehicle" ? "per vehicle" : `for ${passengers} traveller${passengers > 1 ? "s" : ""}`;
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-xl border border-hair p-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{o.title}{o.operator && <span className="font-normal text-slate-600"> · {o.operator}</span>}</p>
        <p className="text-[12px] text-slate-600">{o.subtitle && `${o.subtitle} · `}{clock(o.depart)} → {clock(o.arrive)} · {hours(o.duration_min)}{o.stops ? ` · ${o.stops} stop${o.stops > 1 ? "s" : ""}` : ""}</p>
        <p className="text-[12px] text-slate-600">From {o.source_name ?? "an unnamed site"}, read {when(o.read_at)}{o.price_note && ` · ${o.price_note}`}</p>
      </div>
      <div className="text-right">
        <p className="text-sm font-bold">{money(o.price, "INR")}</p>
        <p className="text-[11px] text-slate-600">{per}, one way</p>
        <FareBadge fare={o.fare} />
      </div>
      <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
        {o.booking_url && <a href={o.booking_url} target="_blank" rel="noopener noreferrer nofollow" className="btn-soft min-h-[44px] text-sm sm:min-h-[36px]">Check on {o.source_name ?? "the site"}<span className="sr-only"> (opens a new tab)</span></a>}
        <button type="button" disabled={busy} onClick={onUse} className="btn-primary min-h-[44px] text-sm disabled:opacity-60 sm:min-h-[36px]">Use this fare</button>
      </div>
    </li>
  );
}

export function TransportCard({ tripId, chosen, currency, onCosts }: { tripId: string; chosen: IntercityChoice | null; currency: string; onCosts: (c: CostSummary) => void }) {
  const toast = useToast();
  const [origin, setOrigin] = useState(chosen?.origin ?? "");
  const [date, setDate] = useState("");
  const [result, setResult] = useState<TransportSearch | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  const search = async () => {
    if (origin.trim().length < 2) { setError(new Error("Enter the city you start from.")); return; }
    setLoading(true); setError(null); setResult(null);
    try { setResult(await api.transport(tripId, origin, date || undefined)); }
    catch (e) { setError(e as Error); }
    finally { setLoading(false); }
  };
  const use = async (o: TransportOption) => {
    if (!result) return;
    setBusy(true);
    try {
      onCosts(await api.chooseTransport(tripId, { origin: result.origin.name, date: result.date, option_id: o.option_id }));
      toast({ text: "Fare added to day 1. Totals recalculated.", icon: "savings" });
    } catch (e) { toast({ text: formatApiError(e), icon: "error" }); }
    finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try { onCosts(await api.clearTransport(tripId)); toast({ text: "Fare removed from the budget.", icon: "savings" }); }
    catch (e) { toast({ text: formatApiError(e), icon: "error" }); }
    finally { setBusy(false); }
  };

  return (
    <section aria-label="Getting there" className="card p-5">
      <div className="flex flex-wrap items-center gap-4">
        <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-coral-wash text-coral-deep"><Icon name="commute" /></span>
        <div className="min-w-0 flex-1"><h2 className="font-semibold">Getting there</h2><p className="text-xs text-slate-600">Compare flights, trains, buses and cabs to this destination, one way. Fares are not quotes and are never booked here.</p></div>
      </div>
      {chosen && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-sky p-3 text-[13px]">
          <span className="min-w-0 flex-1"><b>In your budget:</b> {chosen.summary} · <b>{money(chosen.amount, "INR")}</b> <FareBadge fare={chosen.fare} /><span className="block text-[12px] text-slate-600">Read {when(chosen.read_at)}. {currency !== "INR" && `Not added to the total: fares are in INR and this budget is in ${currency}.`}</span></span>
          <button type="button" disabled={busy} onClick={remove} className="btn-soft min-h-[44px] text-sm disabled:opacity-60 sm:min-h-[36px]">Remove</button>
        </div>
      )}
      <form onSubmit={(e) => { e.preventDefault(); search(); }} className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] sm:items-end">
        <label><span className="text-sm font-semibold">From</span>
          <input value={origin} onChange={(e) => setOrigin(e.target.value)} maxLength={60} placeholder="City or station code, e.g. Ahmedabad" className="input mt-1.5 !min-h-[44px] sm:!h-10 sm:!min-h-0" /></label>
        <label><span className="text-sm font-semibold">Date</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-describedby="transport-date-hint" className="input mt-1.5 !min-h-[44px] sm:!h-10 sm:!min-h-0" /></label>
        <button type="submit" disabled={loading} className="btn-primary min-h-[44px] disabled:opacity-60 sm:min-h-[40px]">{loading ? "Searching…" : "Compare fares"}</button>
      </form>
      <p id="transport-date-hint" className="mt-1 text-[11px] text-slate-600">Empty date: the trip&apos;s first day. A new route can take up to a minute.</p>

      <div aria-live="polite" className="mt-4 space-y-4">
        {loading && <p role="status" className="text-sm text-slate-600">Looking up fares…</p>}
        {error && <ErrorBox error={error} onRetry={search} />}
        {result && result.modes.length === 0 && <p className="rounded-xl bg-sky p-3 text-[13px]">No fares found from {result.origin.name} to {result.destination.name}{result.notes[0] ? `: ${result.notes[0]}` : "."}</p>}
        {result && result.modes.length > 0 && <>
          <p className="text-sm"><b>{result.origin.name} → {result.destination.name}</b> on {result.date} for {result.passengers} traveller{result.passengers > 1 ? "s" : ""}</p>
          <Freshness r={result} />
          {result.modes.map((m) => (
            <div key={m.mode}>
              <h3 className="flex items-center gap-2 text-sm font-semibold"><Icon name={modeIcon[m.mode] ?? "commute"} className="!text-[18px]" aria-hidden="true" />{modeName[m.mode] ?? m.mode}<span className="text-[12px] font-normal text-slate-600">{m.options.length} of {m.count} shown</span></h3>
              <ul className="mt-2 space-y-2">{m.options.map((o) => <OptionRow key={o.option_id} o={o} passengers={result.passengers} busy={busy} onUse={() => use(o)} />)}</ul>
            </div>
          ))}
          {result.notes.length > 0 && <ul className="list-disc pl-5 text-[12px] text-slate-600">{result.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
        </>}
        {result && <p className="text-[11px] text-slate-600">{result.attribution} Confirm on the operator&apos;s site before booking.</p>}
      </div>
    </section>
  );
}
