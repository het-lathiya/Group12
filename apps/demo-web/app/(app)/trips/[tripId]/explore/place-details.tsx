"use client";

import { PriceUnknown, safeUrl } from "@/components/anycity";
import { PhotoCredit, usableImage } from "@/components/place-photo";
import { ErrorBox, Skeleton } from "@/components/states";
import { api, fmtDate, type PlaceDetail } from "@/lib/api";
import { priceText } from "@/lib/price-label";
import { useLoad } from "@/lib/session";

const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const verification: Record<string, string> = { curated_checked: "Curated and checked", imported_osm: "Imported from OpenStreetMap", estimated: "Estimated" };
const day = (iso: string) => fmtDate(iso, { day: "numeric", month: "short", year: "numeric" });

function Hours({ place, live }: { place: PlaceDetail; live: boolean }) {
  // Missing hours are never guessed (FR-018 AC2).
  if (place.hours_label === "unavailable" || place.hours.length === 0) return <>{live ? "Hours unknown" : "Hours unavailable"}</>;
  return (
    <>
      <p className="font-semibold">{place.hours_label === "estimate" ? "Estimate" : place.hours_checked_on ? `Curated, checked on ${day(place.hours_checked_on)}` : "Curated"}</p>
      <ul>
        {place.hours.map((h, i) => (
          <li key={i} className="flex justify-between gap-3"><span>{weekdays[h.weekday - 1]}</span><span>{h.is_closed ? "Closed" : `${h.open_time}–${h.close_time}${h.closes_next_day ? " (next day)" : ""}`}</span></li>
        ))}
      </ul>
    </>
  );
}

/** A place's facts as API-17 sent them, each with its label (FR-018). */
export function PlaceDetails({ id, live }: { id: string; live: boolean }) {
  const place = useLoad(() => api.place(id), [id]);
  if (place.error) return <div className="mt-3"><ErrorBox error={place.error} onRetry={place.reload} /></div>;
  if (!place.data) return <div role="status" aria-label="Loading place details"><Skeleton className="mt-3 h-32" /></div>;
  const p = place.data;
  const imported = p.verification_status === "imported_osm";
  const url = safeUrl(p.source.url);
  const photo = usableImage(p.image);
  return (
    <div className="mt-3 rounded-lg bg-canvas p-3 text-xs text-body">
      {photo && (
        <figure className="mb-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- images are unoptimised (static export) */}
          <img src={photo.url} alt={p.name} width={640} height={427} loading="lazy" className="h-40 w-full rounded-lg object-cover" />
          <figcaption><PhotoCredit image={photo} className="mt-1 text-slate-600" /></figcaption>
        </figure>
      )}
      {p.description && <p className="mb-3">{p.description}</p>}
      <dl className="space-y-2 break-words">
        <div><dt className="font-bold text-slate">Opening hours</dt><dd><Hours place={p} live={live} /></dd></div>
        <div><dt className="font-bold text-slate">Price</dt><dd>{!p.price || p.price_label === "unavailable" || p.price.label === "unavailable" ? <PriceUnknown /> : <>{priceText(p.price.min, p.price.max, p.price.currency, imported)}{!imported && ` (${p.price.label === "estimate" ? "Estimate" : "Curated"})`}</>}</dd></div>
        <div><dt className="font-bold text-slate">Verification</dt><dd>{verification[p.verification_status] ?? "Not verified"}</dd></div>
        {p.address && <div><dt className="font-bold text-slate">Address</dt><dd>{p.address}</dd></div>}
        <div>
          <dt className="font-bold text-slate">Source</dt>
          <dd>
            {url ? <a href={url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="font-semibold underline">{p.source.name}<span className="sr-only"> (opens in a new tab)</span></a> : p.source.name} · {p.source.licence}
            {p.source.retrieved_on && ` · retrieved ${day(p.source.retrieved_on)}`}
            {p.source.attribution_text && <span className="block">{p.source.attribution_text}</span>}
          </dd>
        </div>
      </dl>
    </div>
  );
}
