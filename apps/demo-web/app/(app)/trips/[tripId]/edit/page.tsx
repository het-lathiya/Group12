"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { useToast } from "@/components/fx";
import { useTrip } from "@/components/shell";
import { Empty, ErrorBox, LoadingCards } from "@/components/states";
import { Icon } from "@/components/ui";
import { api, ApiError, fmtDate, fmtTime, formatApiError, placePhoto, range, type EditResult } from "@/lib/api";
import { useLoad } from "@/lib/session";

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

const validTime = (v: string) => HHMM.test(v);
// The API's limits for one stop (DurationMin).
const validDuration = (v: string) => /^\d+$/.test(v) && Number(v) >= 15 && Number(v) <= 480;

function EditInput({ type, value, disabled, label, valid, onInvalid, onCommit }: { type: "time" | "number"; value: string; disabled: boolean; label: string; valid: (v: string) => boolean; onInvalid: () => void; onCommit: (next: string) => Promise<boolean> }) {
  const [val, setVal] = useState(value);
  return (
    <input type={type} value={val} disabled={disabled} {...(type === "number" ? { min: 15, max: 480, step: 1 } : {})}
      onChange={(e) => setVal(e.target.value)}
      onBlur={() => {
        if (!valid(val)) { setVal(value); onInvalid(); return; }
        if (val !== value) {
          void onCommit(val).then((ok) => { if (!ok) setVal(value); });
        }
      }}
      className="min-h-[44px] w-32 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep sm:min-h-[34px] sm:w-28 sm:px-2" aria-label={label} />
  );
}

export default function Edit() {
  const { tripId, reloadTrip } = useTrip();
  const toast = useToast();
  const it = useLoad(() => api.itinerary(tripId), [tripId]);
  const [busy, setBusy] = useState<string | null>(null);

  const apply = (r: EditResult) => it.setData((d) => {
    if (!d) return d;
    const byNum = new Map(d.days.map((day) => [day.day_number, day]));
    r.changed_days.forEach((c) => byNum.set(c.day_number, c));
    return { ...d, plan_revision: r.plan_revision, totals: r.totals, findings: r.findings, days: [...byNum.values()].sort((a, b) => a.day_number - b.day_number) };
  });

  const run = async (key: string, fn: (rev: number) => Promise<EditResult>, msg: string): Promise<boolean> => {
    if (!it.data) return false;
    setBusy(key);
    try { apply(await fn(it.data.plan_revision)); toast({ text: msg, icon: "check_circle" }); reloadTrip(); return true; }
    catch (e) {
      const a = e as ApiError;
      toast({ text: formatApiError(e), icon: "error" });
      if (a.code === "STALE_PLAN") { it.reload(); reloadTrip(); }
      return false;
    } finally { setBusy(null); }
  };

  const validate = async () => {
    if (!it.data) return;
    setBusy("validate");
    try {
      const res = await api.validate(tripId, it.data.plan_revision);
      it.setData((d) => d && { ...d, findings: res.findings, plan_revision: res.plan_revision });
      const issues = res.validation_summary.errors + res.validation_summary.warnings;
      toast({ text: issues === 0 ? "Plan validated — no problems found." : `Plan validated — ${res.validation_summary.errors} errors, ${res.validation_summary.warnings} warnings.`, icon: "fact_check" });
    } catch (e) {
      const a = e as ApiError;
      toast({ text: formatApiError(e), icon: "error" });
      if (a.code === "STALE_PLAN") { it.reload(); reloadTrip(); }
    } finally { setBusy(null); }
  };

  if (it.error) return (it.error as ApiError).code === "NOT_FOUND" ? <Empty icon="edit_note" title="Nothing to edit yet" text="Generate an itinerary first." action={<Link href={`/trips/${tripId}/generate/`} className="btn-primary min-h-[44px]"><Icon name="auto_awesome" aria-hidden="true" />Generate</Link>} /> : <ErrorBox error={it.error} onRetry={it.reload} />;
  if (!it.data) return <div role="status" aria-label="Loading itinerary editor"><LoadingCards n={3} h="h-48" /></div>;
  const days = it.data.days;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-coral-wash text-coral-deep" aria-hidden="true"><Icon name="edit_note" /></span>
          <div className="min-w-0"><p className="font-semibold">Edit itinerary</p><p className="text-xs text-slate-600">Move, retime, lock or remove stops. The server recalculates times and costs. Rev {it.data.plan_revision}.</p></div>
        </div>
        <motion.button type="button" whileTap={{ scale: 0.95 }} onClick={validate} disabled={busy !== null} className="btn-soft min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep focus-visible:ring-offset-2 disabled:opacity-50 sm:min-h-[36px]"><Icon name="fact_check" className="!text-[16px]" aria-hidden="true" />{busy === "validate" ? "Checking…" : "Validate plan"}</motion.button>
      </div>

      {days.map((day) => (
        <section key={day.day_number} aria-label={`Day ${day.day_number}${day.theme ? `: ${day.theme}` : ""}`} className="card p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="shrink-0 rounded-lg bg-slate px-2.5 py-1 text-xs font-bold text-white">Day {day.day_number}</span>
            <p className="min-w-0 flex-1 font-semibold">{day.theme ?? fmtDate(day.date)}</p>
            <span className="shrink-0 text-xs text-slate-600">{range(day.day_cost.min, day.day_cost.max, day.day_cost.currency)}</span>
          </div>
          <ul className="mt-4 space-y-2">
            <AnimatePresence initial={false}>
              {day.items.map((x, i) => (
                <motion.li key={x.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -30 }}
                  className={`flex flex-wrap items-center gap-2.5 rounded-xl border border-hair bg-canvas/60 p-2 sm:gap-3 ${busy?.startsWith(x.id) ? "opacity-50" : ""}`}>
                  <div className="flex flex-row sm:flex-col">
                    <button type="button" onClick={() => run(x.id + "up", (rev) => api.moveItem(x.id, { plan_revision: rev, position: i, day_number: day.day_number }), "Moved up")} disabled={i === 0 || busy !== null || x.is_locked} className="grid h-11 w-11 place-items-center rounded-lg text-slate-600 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep disabled:opacity-30 sm:h-7 sm:w-7" aria-label={`Move ${x.place.name} up`}><Icon name="keyboard_arrow_up" aria-hidden="true" /></button>
                    <button type="button" onClick={() => run(x.id + "dn", (rev) => api.moveItem(x.id, { plan_revision: rev, position: i + 2, day_number: day.day_number }), "Moved down")} disabled={i === day.items.length - 1 || busy !== null || x.is_locked} className="grid h-11 w-11 place-items-center rounded-lg text-slate-600 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep disabled:opacity-30 sm:h-7 sm:w-7" aria-label={`Move ${x.place.name} down`}><Icon name="keyboard_arrow_down" aria-hidden="true" /></button>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={placePhoto(x.place.category)} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                  <div className="min-w-[140px] flex-1">
                    <p className="truncate text-sm font-semibold">{x.place.name}</p>
                    <p className="text-xs capitalize text-slate-600">{fmtTime(x.start_time)}–{fmtTime(x.end_time)} • {x.place.category} • {x.duration_min} min</p>
                  </div>
                  {days.length > 1 && (
                    <select value={day.day_number} disabled={busy !== null || x.is_locked} onChange={(e) => run(x.id + "day", (rev) => api.moveItem(x.id, { plan_revision: rev, day_number: +e.target.value }), `Moved to Day ${e.target.value}`)} className="min-h-[44px] rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep sm:min-h-[34px] sm:px-2" aria-label={`Move ${x.place.name} to day`}>
                      {days.map((d) => <option key={d.day_number} value={d.day_number}>Day {d.day_number}</option>)}
                    </select>
                  )}
                  <EditInput type="time" key={`t:${x.id}:${x.start_time}`} value={x.start_time} disabled={busy !== null || x.is_locked} label={`Start time for ${x.place.name}`}
                    valid={validTime} onInvalid={() => toast({ text: "Enter a valid start time.", icon: "error" })}
                    onCommit={(next) => run(x.id + "t", (rev) => api.moveItem(x.id, { plan_revision: rev, start_time: next }), "Time updated")} />
                  <span className="flex items-center gap-1 text-xs text-slate-600">
                    <EditInput type="number" key={`d:${x.id}:${x.duration_min}`} value={String(x.duration_min)} disabled={busy !== null || x.is_locked} label={`Duration in minutes for ${x.place.name}`}
                      valid={validDuration} onInvalid={() => toast({ text: "Enter a duration from 15 to 480 whole minutes.", icon: "error" })}
                      onCommit={(next) => run(x.id + "d", (rev) => api.moveItem(x.id, { plan_revision: rev, duration_min: Number(next) }), "Duration updated")} />min
                  </span>
                  <button type="button" aria-pressed={x.is_locked} onClick={() => run(x.id + "lock", (rev) => api.moveItem(x.id, { plan_revision: rev, is_locked: !x.is_locked }), x.is_locked ? "Unlocked" : "Locked")} disabled={busy !== null} className={`grid h-11 w-11 place-items-center rounded-lg hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep sm:h-9 sm:w-9 ${x.is_locked ? "text-coral-deep" : "text-slate-600"}`} aria-label={`Lock ${x.place.name}`}><Icon name={x.is_locked ? "lock" : "lock_open"} aria-hidden="true" /></button>
                  <button type="button" onClick={() => { if (confirm(`Remove “${x.place.name}” from Day ${day.day_number}?`)) void run(x.id + "del", (rev) => api.deleteItem(x.id, rev), `Removed ${x.place.name}`); }} disabled={busy !== null || x.is_locked} className="grid h-11 w-11 place-items-center rounded-lg text-slate-600 hover:bg-white hover:text-coral-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep disabled:opacity-30 sm:h-9 sm:w-9" aria-label={`Remove ${x.place.name}`}><Icon name="delete" aria-hidden="true" /></button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <Link href={`/trips/${tripId}/explore/`} className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line py-2.5 text-sm font-semibold text-slate-600 hover:border-coral-deep hover:text-coral-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep focus-visible:ring-offset-2">
            <Icon name="add" aria-hidden="true" />Add a stop from Explore
          </Link>
        </section>
      ))}
    </div>
  );
}
