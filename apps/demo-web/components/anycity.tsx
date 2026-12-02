"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui";
import { api, formatApiError, type Attribution, type CityCandidate, type LiveDestination, type SourceRef } from "@/lib/api";
import { anyCityOn } from "@/lib/flags";
import { importView, isTerminal, pollDelay } from "@/lib/import-progress";
import { useLoad } from "@/lib/session";

// Any-city mode in demo-web (Amendment A2 §9): city search, import progress, live labels and
// attribution. Everything here renders nothing while any_city_mode is OFF.

/** Shown once a live city is chosen (IMD-233); A2's hint text, shortened. */
export const LIVE_CHOSEN_NOTE = "Live data from OpenStreetMap and Wikivoyage, not checked by our team; hours and prices may be unknown.";
export const SEARCH_ATTRIBUTION = "Search by Nominatim · © OpenStreetMap contributors";
export const CC_BY_SA_URL = "https://creativecommons.org/licenses/by-sa/4.0/";
const MIN_CHARS = 2;
const DEBOUNCE_MS = 400;

/** "Udaipur, Rajasthan, India · city" */
export function candidateLabel(c: CityCandidate): string {
  let country = c.country_code;
  try { country = new Intl.DisplayNames(["en"], { type: "region" }).of(c.country_code.toUpperCase()) ?? country; } catch { /* unknown code: keep it */ }
  return `${[c.name, c.region, country].filter(Boolean).join(", ")} · ${c.kind}`;
}

/** Only an https URL becomes a link (A1 §11). */
export function safeUrl(url: string | null | undefined): string | null {
  return url?.startsWith("https://") ? url : null;
}

/** The result to open without a click: the only result, or the only one named like the query ("Kochi, Kerala" → "Kochi"). */
export function autoPick(results: CityCandidate[], query: string): CityCandidate | null {
  if (results.length === 1) return results[0];
  const name = query.split(",")[0].trim().toLowerCase();
  const same = results.filter((c) => c.name.toLowerCase() === name);
  return same.length === 1 ? same[0] : null;
}

export type CuratedOption = { id: string; name: string; region: string | null; country_code: string; is_sample: boolean };

type SearchProps = {
  /** Curated destinations from the API; names that match the field are listed first. */
  curated: CuratedOption[];
  selectedId: string;
  inputId: string;
  labelledBy: string;
  /** Prefill from the landing page (?q=, a chip or a card); it is searched at once. */
  initialTerm?: string;
  /** A landing city with no curated match: a single clear live result is opened without a click. */
  autoQuery?: string;
  onPickCurated: (destinationId: string) => void;
  onReady: (live: LiveDestination) => void;
  /** The traveller typed, so the earlier choice no longer matches the field. */
  onEdit?: () => void;
};

const optionCls = "flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold transition hover:bg-canvas focus-visible:bg-canvas focus-visible:outline-2 focus-visible:outline-coral disabled:opacity-50";

/**
 * The new-trip "Where" field (IMD-233): one search box and one list, curated matches first, then
 * Nominatim results while any-city mode is ON. A live result starts the A2 import flow.
 */
export function DestinationSearch({ curated, selectedId, inputId, labelledBy, initialTerm = "", autoQuery = "", onPickCurated, onReady, onEdit }: SearchProps) {
  const liveOn = anyCityOn();
  const [term, setTerm] = useState(initialTerm);
  const [submitted, setSubmitted] = useState(liveOn && initialTerm.trim().length >= MIN_CHARS ? initialTerm.trim() : "");
  const autoPending = useRef(autoQuery.trim() !== "");
  const [chosen, setChosen] = useState<{ ref: string; live: LiveDestination; attempt: number } | null>(null);
  const [resolving, setResolving] = useState(false);
  const [resolveErr, setResolveErr] = useState<string | null>(null);

  // Debounced live search; Enter searches at once.
  useEffect(() => {
    if (!liveOn) return;
    const t = setTimeout(() => setSubmitted(term.trim().length >= MIN_CHARS ? term.trim() : ""), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [term, liveOn]);

  const resolve = async (ref: string) => {
    setResolving(true); setResolveErr(null);
    try {
      const live = await api.resolveCity(ref);
      setChosen((prev) => ({ ref, live, attempt: (prev?.attempt ?? 0) + 1 }));
    } catch (e) {
      setResolveErr(formatApiError(e));
    } finally {
      setResolving(false);
    }
  };

  const pickCurated = (id: string, name: string) => { setChosen(null); setResolveErr(null); setTerm(name); onPickCurated(id); };
  const choose = (c: CityCandidate) => {
    if (c.data_tier === "curated" && c.destination_id) return pickCurated(c.destination_id, c.name);
    setChosen(null);
    void resolve(c.osm_ref);
  };

  const results = useLoad(submitted ? async () => {
    const found = await api.searchCities(submitted);
    if (autoPending.current && submitted === autoQuery.trim()) {
      autoPending.current = false;
      const pick = autoPick(found.results, autoQuery);
      if (pick) choose(pick);
    }
    return found;
  } : null, [submitted]);

  const searchNearby = (city: string) => { setTerm(city); setSubmitted(city); setChosen(null); };
  const needle = term.split(",")[0].trim().toLowerCase();
  const curatedMatches = needle ? curated.filter((d) => d.name.toLowerCase().includes(needle)) : [];
  const shown = new Set(curatedMatches.map((d) => d.id));
  // A curated city found by Nominatim is listed once, in the curated part.
  const liveList = submitted ? (results.data?.results ?? []).filter((c) => !(c.destination_id && shown.has(c.destination_id))) : [];
  const tooShort = liveOn && term.trim().length > 0 && term.trim().length < MIN_CHARS && curatedMatches.length === 0;
  // aria-controls may only name the list while it exists.
  const hasOptions = curatedMatches.length > 0 || liveList.length > 0;
  const nothing = needle !== "" && curatedMatches.length === 0 && (!liveOn ? true : !!results.data && liveList.length === 0 && submitted !== "");

  return (
    <div className="space-y-3">
      <div className="relative">
        <Icon name="search" className="absolute left-4 top-3.5 text-coral" />
        <input id={inputId} type="search" value={term} maxLength={100} autoComplete="off" autoFocus aria-labelledby={labelledBy} aria-controls={hasOptions ? "destination-options" : undefined}
          onChange={(e) => { setTerm(e.target.value); setChosen(null); setResolveErr(null); onEdit?.(); }}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (liveOn && term.trim().length >= MIN_CHARS) setSubmitted(term.trim()); } }}
          placeholder={liveOn ? "Search a city, town or village" : "Search destinations"} className="input pl-11 !text-base" />
        {results.loading && <span aria-hidden className="absolute right-4 top-4 h-4 w-4 animate-spin rounded-full border-2 border-coral/30 border-t-coral" />}
      </div>
      {tooShort && <p className="text-xs text-coral-deep" aria-live="polite">Enter at least {MIN_CHARS} characters.</p>}
      {hasOptions && (
        <ul id="destination-options" aria-label="Destination suggestions" className="divide-y divide-line overflow-hidden rounded-xl border border-line">
          {curatedMatches.map((d) => (
            <li key={d.id}>
              <button type="button" disabled={resolving} aria-pressed={selectedId === d.id} onClick={() => pickCurated(d.id, d.name)} className={`${optionCls} ${selectedId === d.id ? "bg-coral-wash" : ""}`}>
                <Icon name={selectedId === d.id ? "check_circle" : "verified"} className="!text-[16px] text-coral-deep" />
                <span className="min-w-0 flex-1">{[d.name, d.region].filter(Boolean).join(", ")}{d.is_sample ? " · sample" : ""}</span>
                <span className="chip !py-0.5 !text-[11px]">Curated</span>
              </button>
            </li>
          ))}
          {liveList.map((c) => (
            <li key={c.osm_ref}>
              <button type="button" disabled={resolving} onClick={() => choose(c)} aria-pressed={chosen?.ref === c.osm_ref} className={`${optionCls} ${chosen?.ref === c.osm_ref ? "bg-coral-wash" : ""}`}>
                <Icon name="location_on" className="!text-[16px] text-coral-deep" />
                <span className="min-w-0 flex-1">{candidateLabel(c)}</span>
                <span className="chip !py-0.5 !text-[11px]">{c.data_tier === "curated" ? "Curated" : "Live data"}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {liveList.length > 0 && <p className="text-[11px] text-body">{SEARCH_ATTRIBUTION}</p>}
      {results.loading && <p role="status" className="text-xs text-body">Searching cities…</p>}
      {results.error && (
        <p role="alert" className="flex flex-wrap items-center gap-2 rounded-xl bg-coral-wash p-3 text-sm text-coral-deep">
          {formatApiError(results.error)}
          <button type="button" onClick={results.reload} className="btn-soft !py-1 !text-xs">Try again</button>
        </p>
      )}
      {nothing && <p role="status" className="text-sm text-body">No destination matches “{term.trim()}”.{liveOn ? "" : ` Available: ${curated.map((d) => d.name).join(", ")}.`}</p>}
      {chosen && <p className="text-xs text-body">{LIVE_CHOSEN_NOTE}</p>}
      {resolving && <p role="status" className="text-sm text-body">Checking this place…</p>}
      {resolveErr && <p role="alert" className="rounded-xl bg-coral-wash p-3 text-sm text-coral-deep">{resolveErr}</p>}
      {chosen && <ImportProgress key={chosen.attempt} live={chosen.live} onReady={onReady} onSearchNearby={searchNearby} onRetry={() => resolve(chosen.ref)} />}
    </div>
  );
}

export function ImportProgress({ live, onReady, onSearchNearby, onRetry }: {
  live: LiveDestination; onReady: (live: LiveDestination) => void; onSearchNearby: (city: string) => void; onRetry: () => void;
}) {
  const [cur, setCur] = useState(live);
  const [pollErr, setPollErr] = useState<string | null>(null);
  const reported = useRef(false);

  useEffect(() => {
    if (isTerminal(live.import.status)) return;
    let on = true;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async (n: number) => {
      try {
        const next = await api.importStatus(live.destination_id);
        if (!on) return;
        setCur(next);
        if (!isTerminal(next.import.status)) timer = setTimeout(() => tick(n + 1), pollDelay(n + 1));
      } catch (e) {
        if (on) setPollErr(formatApiError(e));
      }
    };
    timer = setTimeout(() => tick(0), pollDelay(0));
    return () => { on = false; clearTimeout(timer); };
  }, [live]);

  const view = importView(cur);
  useEffect(() => {
    if (view.phase === "ready" && !reported.current) { reported.current = true; onReady(cur); }
  }, [view.phase, cur, onReady]);

  const tone = pollErr || view.phase === "failed" || view.phase === "insufficient" ? "bg-coral-wash text-coral-deep" : view.phase === "ready" ? "bg-mint-wash text-slate" : "bg-sky text-slate";
  const icon = pollErr || view.phase === "failed" ? "error" : view.phase === "insufficient" ? "info" : view.phase === "ready" ? "check_circle" : null;
  return (
    <div className={`space-y-3 rounded-xl p-4 ${tone}`}>
      <p role="status" aria-live="polite" className="flex items-start gap-2 text-sm font-semibold">
        {icon ? <Icon name={icon} className="!text-[18px]" /> : <span aria-hidden className="mt-0.5 block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-coral/30 border-t-coral" />}
        <span>{pollErr ?? view.text}</span>
      </p>
      {!pollErr && view.phase === "insufficient" && view.nearby && (
        <button type="button" onClick={() => onSearchNearby(view.nearby!)} className="btn-soft !text-xs"><Icon name="search" className="!text-[15px]" />Search {view.nearby}</button>
      )}
      {(pollErr || view.phase === "failed") && (
        <button type="button" onClick={onRetry} className="btn-soft !text-xs"><Icon name="refresh" className="!text-[15px]" />Try again</button>
      )}
    </div>
  );
}

/** A trip's destination tier and attribution from API-79; no request while the switch is OFF. */
export function useLiveDestination(destinationId: string | undefined) {
  const on = anyCityOn() && !!destinationId;
  const detail = useLoad(on ? () => api.destination(destinationId!) : null, [destinationId, on]);
  const live = detail.data?.data_tier === "live";
  return { live, attribution: live ? detail.data!.attribution : [] };
}

/** Where a place's data comes from (A2 §9.2): OpenStreetMap on a live destination, else curated. */
export function SourceBadge({ live, sourceName }: { live: boolean; sourceName?: string | null }) {
  if (!anyCityOn()) return null;
  const text = live ? sourceName || "OpenStreetMap" : "Curated";
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-2 py-0.5 text-[11px] font-bold text-body">
      <Icon name={live ? "public" : "verified"} className="!text-[12px]" /><span className="sr-only">Source: </span>{text}
    </span>
  );
}

export function PriceUnknown() {
  return <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800"><Icon name="help" className="!text-[12px]" />Price unknown</span>;
}

/** The data-sources footer of a page showing live data (A2 §9.2, §9.3), texts verbatim from API-79. */
export function LiveAttribution({ attribution }: { attribution: Attribution[] }) {
  if (!anyCityOn() || attribution.length === 0) return null;
  return (
    <footer aria-labelledby="data-sources" className="card col-span-full p-4 text-xs text-body">
      <h2 id="data-sources" className="text-sm font-bold text-slate">Data sources</h2>
      <ul className="mt-2 space-y-2">
        {attribution.map((a, i) => {
          const url = safeUrl(a.url);
          const ccBySa = /cc[\s-]?by[\s-]?sa/i.test(a.licence);
          return (
            <li key={`${a.source_name}-${i}`} className="break-words">
              <p>{a.attribution_text ?? `${a.source_name} (${a.licence})`}</p>
              <p className="flex flex-wrap gap-x-4">
                {url && <a href={url} target="_blank" rel="noopener noreferrer" className="font-semibold text-coral-deep underline">{a.source_name} source<span className="sr-only"> (opens in a new tab)</span></a>}
                {ccBySa && <a href={CC_BY_SA_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-coral-deep underline">CC BY-SA 4.0 licence<span className="sr-only"> (opens in a new tab)</span></a>}
              </p>
            </li>
          );
        })}
      </ul>
    </footer>
  );
}

/** The guide and place sources an AI note cites (A1 §7.1, prompt v5): https links only, with licence. */
export function Citations({ sources }: { sources: SourceRef[] }) {
  if (sources.length === 0) return null;
  return (
    <div className="mt-3 rounded-lg bg-canvas p-2 text-[11px] text-body">
      <p className="font-bold text-slate">Sources</p>
      <ul>
        {sources.slice(0, 3).map((s, k) => {
          const href = safeUrl(s.url);
          const meta = [s.kind === "guide" ? "Guide" : "Place record", s.source_name, s.attribution_text || s.licence].filter(Boolean).join(" · ");
          return (
            <li key={k} className="break-words">
              • {href ? <a href={href} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="font-semibold underline">{s.title}<span className="sr-only"> (opens in a new tab)</span></a> : <b>{s.title}</b>} <span>({meta})</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
