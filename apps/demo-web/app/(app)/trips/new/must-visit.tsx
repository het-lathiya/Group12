"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui";
import { api, formatApiError } from "@/lib/api";
import { useLoad } from "@/lib/session";

export type MustVisit = { id: string; name: string };
export const MAX_MUST_VISIT = 10;

/** Find and choose up to 10 must-visit places of the destination (FR-009). */
export function MustVisitPicker({ destinationId, selected, onChange }: { destinationId: string; selected: MustVisit[]; onChange: (places: MustVisit[]) => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  // The button that was pressed disappears, so keep keyboard focus in this section.
  const choose = (places: MustVisit[]) => { onChange(places); heading.current?.focus(); };
  const [term, setTerm] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => { const t = setTimeout(() => setQuery(term.trim()), 300); return () => clearTimeout(t); }, [term]);
  const results = useLoad(query ? () => api.places({ destination_id: destinationId, q: query, limit: 8 }) : null, [destinationId, query]);
  const full = selected.length >= MAX_MUST_VISIT;
  const found = query ? (results.data?.items ?? []).filter((p) => !selected.some((s) => s.id === p.id)) : [];

  return (
    <section aria-labelledby="must-visit-heading" className="space-y-3">
      <h3 ref={heading} tabIndex={-1} id="must-visit-heading" className="scroll-mt-24 text-sm font-semibold">Must-visit places <span className="font-normal text-body">({selected.length} of {MAX_MUST_VISIT}, optional)</span></h3>
      {selected.length > 0 && (
        <ul aria-label="Chosen must-visit places" className="flex flex-wrap gap-2">
          {selected.map((p) => (
            <li key={p.id}><button type="button" onClick={() => choose(selected.filter((x) => x.id !== p.id))} aria-label={`Remove ${p.name}`} className="chip chip-active min-h-[44px] sm:min-h-0">{p.name}<Icon name="close" className="!text-[14px]" /></button></li>
          ))}
        </ul>
      )}
      <input type="search" value={term} maxLength={80} autoComplete="off" disabled={full} onChange={(e) => setTerm(e.target.value)} aria-label="Search must-visit places" placeholder="Search places to include" className="input" />
      {full && <p role="status" className="text-xs text-body">You can choose up to {MAX_MUST_VISIT} places.</p>}
      {query && results.loading && <p role="status" className="text-xs text-body">Searching places…</p>}
      {query && results.error && <p role="alert" className="text-sm text-danger">{formatApiError(results.error)} <button type="button" onClick={results.reload} className="font-semibold underline">Try again</button></p>}
      {query && results.data && found.length === 0 && <p role="status" className="text-xs text-body">No more places match “{query}”.</p>}
      {!full && found.length > 0 && (
        <ul aria-label="Must-visit search results" className="divide-y divide-line overflow-hidden rounded-xl border border-line">
          {found.map((p) => (
            <li key={p.id}><button type="button" onClick={() => choose([...selected, { id: p.id, name: p.name }])} aria-label={`Add ${p.name}`} className="flex min-h-[44px] w-full items-center justify-between gap-2 px-4 py-2 text-left text-sm hover:bg-canvas focus-visible:bg-canvas focus-visible:outline-2 focus-visible:outline-moss">{p.name}<Icon name="add" className="!text-[16px]" /></button></li>
          ))}
        </ul>
      )}
    </section>
  );
}
