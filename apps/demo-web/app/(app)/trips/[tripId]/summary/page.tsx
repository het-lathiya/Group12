"use client";

import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LiveAttribution, PriceUnknown, SourceBadge, useLiveDestination } from "@/components/anycity";
import { CountUp, useToast } from "@/components/fx";
import { useTrip } from "@/components/shell";
import { Empty, ErrorBox, LoadingCards } from "@/components/states";
import { PhotoRow } from "@/components/place-photo";
import { Icon } from "@/components/ui";
import { api, ApiError, destinationPhoto, fmtDate, fmtTime, formatApiError, legIcon, legText, money } from "@/lib/api";
import { useLoad } from "@/lib/session";

export default function Summary() {
  const { tripId, trip: shellTrip } = useTrip();
  const { live, attribution } = useLiveDestination(shellTrip?.destination_id);
  const router = useRouter();
  const toast = useToast();
  const [duplicating, setDuplicating] = useState(false);
  const s = useLoad(() => api.summary(tripId), [tripId]);

  if (s.error) return (s.error as ApiError).code === "NOT_FOUND" ? <Empty icon="summarize" title="Nothing to summarise yet" text="Generate an itinerary first." /> : <ErrorBox error={s.error} onRetry={s.reload} />;
  if (!s.data) return <div role="status" aria-label="Loading trip summary"><LoadingCards n={3} h="h-56" /></div>;
  const { trip, days, costs, unresolved_findings } = s.data;
  const stops = days.reduce((n, d) => n + d.items.length, 0);
  const km = days.flatMap((d) => d.items).reduce((t, x) => t + (x.travel_from_previous?.distance_m ?? 0), 0) / 1000;

  const share = async () => {
    const text = `${trip.title}\n${days.map((d) => `Day ${d.day_number}: ${d.items.map((x) => x.place.name).join(" → ")}`).join("\n")}`;
    try { await navigator.clipboard.writeText(text); toast({ text: "Plan copied to clipboard", icon: "content_copy" }); } catch { toast({ text: "Couldn't copy", icon: "error" }); }
  };
  const duplicate = async () => {
    if (duplicating) return;
    setDuplicating(true);
    try {
      const t = await api.duplicate(tripId);
      toast({ text: "Trip duplicated", icon: "content_copy" });
      router.push(`/trips/${t.id}/itinerary/`);
    } catch (e) {
      setDuplicating(false);
      toast({ text: formatApiError(e), icon: "error" });
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="relative h-56 overflow-hidden rounded-2xl md:h-72">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={destinationPhoto(trip.destination.name)} alt="" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate/85 via-slate/35 to-transparent" />
        <div className="absolute bottom-5 left-5 right-5 text-white sm:left-6 sm:right-6">
          <span className={unresolved_findings.length ? "rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-slate" : "badge-mint"}>{unresolved_findings.length ? `${unresolved_findings.length} things to check` : "Ready to go"}</span>
          <h2 className="mt-2 text-2xl font-extrabold md:text-3xl">{trip.title}</h2>
          <p className="text-sm text-white/95">{trip.destination.name} • {fmtDate(trip.start_date, { month: "short", day: "numeric" })} – {fmtDate(trip.end_date, { month: "short", day: "numeric", year: "numeric" })} • {trip.adults + trip.children} travellers</p>
        </div>
      </motion.div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[["calendar_month", "Days", <CountUp key="d" to={days.length} />], ["place", "Stops", <CountUp key="s" to={stops} />], ["payments", "Planning total", money(costs.planning_total, costs.currency)], ["route", "Travel", `${km.toFixed(1)} km`]].map(([i, l, v]) => (
          <div key={l as string} className="card print-keep p-4"><Icon name={i as string} className="text-coral-deep" aria-hidden="true" /><p className="mt-2 text-xl font-extrabold">{v}</p><p className="text-xs text-slate-600">{l}</p></div>
        ))}
      </div>

      <section aria-label="Trip itinerary at a glance" className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">At a glance</h3>
          <div className="no-print flex flex-wrap gap-2">
            <button type="button" onClick={duplicate} disabled={duplicating} className="btn-soft min-h-[44px] !text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep focus-visible:ring-offset-2 disabled:opacity-50 sm:min-h-[36px]"><Icon name="content_copy" className="!text-[15px]" aria-hidden="true" />{duplicating ? "Duplicating…" : "Duplicate trip"}</button>
            <button type="button" onClick={() => window.print()} className="btn-soft min-h-[44px] !text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep focus-visible:ring-offset-2 sm:min-h-[36px]"><Icon name="print" className="!text-[15px]" aria-hidden="true" />Print</button>
            <button type="button" onClick={share} className="btn-primary min-h-[44px] !text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep focus-visible:ring-offset-2 sm:min-h-[36px]"><Icon name="ios_share" className="!text-[15px]" aria-hidden="true" />Copy plan</button>
          </div>
        </div>
        <div className="mt-5 space-y-6">
          {days.map((d) => (
            <div key={d.day_number} className="print-keep flex gap-3 sm:gap-4">
              <span className="h-fit shrink-0 rounded-lg bg-slate px-2.5 py-1 text-xs font-bold text-white">Day {d.day_number}</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{d.theme ?? fmtDate(d.date)}</p>
                <p className="text-xs text-slate-600">{fmtDate(d.date)} • {money(d.day_cost.max, d.day_cost.currency)} max</p>
                <ol className="mt-2 space-y-1">
                  {d.items.map((x, i) => <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-body">{i > 0 && x.travel_from_previous && <span className="flex basis-full items-center gap-1 text-xs text-slate-600"><Icon name={legIcon[x.travel_from_previous.mode]} className="!text-[14px]" />{legText(x.travel_from_previous)}</span>}<span className="w-20 shrink-0 text-xs font-semibold text-coral-deep">{fmtTime(x.start_time)}</span>{x.place.name}{live && <SourceBadge live />}{live && (!x.cost || x.cost.label === "unavailable") && <PriceUnknown />}<PhotoRow place={x.place} className="basis-full sm:pl-[5.75rem]" /></li>)}
                </ol>
              </div>
            </div>
          ))}
        </div>
      </section>

      {unresolved_findings.length > 0 && (
        <section aria-label="Before you go" className="card p-5 sm:p-6">
          <h3 className="font-semibold">Before you go</h3>
          <ul className="mt-3 space-y-2 text-sm text-body">
            {unresolved_findings.map((f) => <li key={f.id} className="flex items-start gap-2"><Icon name={f.severity === "error" ? "error" : "warning"} className={`mt-0.5 shrink-0 ${f.severity === "error" ? "text-coral-deep" : "text-amber-700"}`} aria-hidden="true" /><span>{f.day_number ? <b>Day {f.day_number}: </b> : null}{f.message}</span></li>)}
          </ul>
        </section>
      )}
      <LiveAttribution attribution={attribution} />
    </div>
  );
}
