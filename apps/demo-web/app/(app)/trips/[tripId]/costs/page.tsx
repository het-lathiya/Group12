"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { useToast } from "@/components/fx";
import { useTrip } from "@/components/shell";
import { Empty, ErrorBox, LoadingCards } from "@/components/states";
import { TransportCard } from "@/components/transport";
import { Icon } from "@/components/ui";
import { api, ApiError, categoryIcon, formatApiError, money, range } from "@/lib/api";
import { useLoad } from "@/lib/session";
import { SETTING_MAX, validateSetting } from "@/lib/validation";

const catColor: Record<string, string> = { accommodation: "#d9431f", food: "#047857", transport: "#0f172a", activities: "#4338ca", other: "#b45309", contingency: "#475569" };

type BudgetDraft = { pct: number; stay: string; transport: string };

export default function Costs() {
  const { tripId } = useTrip();
  const toast = useToast();
  const c = useLoad(() => api.costs(tripId), [tripId]);
  const [hover, setHover] = useState<string | null>(null);
  const [openDay, setOpenDay] = useState<number | null>(1);
  const [draft, setDraft] = useState<BudgetDraft | null>(null);
  const [saving, setSaving] = useState(false);

  if (c.error) return (c.error as ApiError).code === "NOT_FOUND" ? <Empty icon="payments" title="No costs yet" text="Generate an itinerary first; costs are calculated from it." /> : <ErrorBox error={c.error} onRetry={c.reload} />;
  if (!c.data) return <div role="status" aria-label="Loading trip costs"><LoadingCards n={3} h="h-48" /></div>;

  const d = c.data, cur = d.currency;
  const pct = draft ? draft.pct : d.settings.contingency_pct;
  const stay = draft ? draft.stay : (d.settings.stay_budget_per_night ?? "");
  const transport = draft ? draft.transport : (d.settings.transport_allowance_per_day ?? "");
  const updateDraft = (patch: Partial<BudgetDraft>) => setDraft({ pct, stay, transport, ...patch });
  const notEntered = [d.settings.stay_budget_per_night === null && "stay budget", d.settings.transport_allowance_per_day === null && "transport allowance"].filter(Boolean).join(" or ");

  const lines = d.by_category.filter((x) => parseFloat(x.max) > 0);
  const rawTotalMax = lines.reduce((s, x) => s + parseFloat(x.max), 0);
  const denom = rawTotalMax || 1;
  const R = 70, C = 2 * Math.PI * R;
  const segs = lines.reduce<(typeof lines[number] & { f: number; off: number })[]>((arr, x) => {
    const f = parseFloat(x.max) / denom;
    const off = arr.length ? arr[arr.length - 1].off + arr[arr.length - 1].f : 0;
    arr.push({ ...x, f, off });
    return arr;
  }, []);
  const active = segs.find((s) => s.category === hover);
  const ratio = d.budget.ratio_pct ?? 0;
  const maxDay = Math.max(1, ...d.by_day.map((x) => parseFloat(x.max)));

  const save = async () => {
    for (const [label, value] of [["Stay budget per night", stay], ["Transport allowance per day", transport]]) {
      const problem = validateSetting(label, value);
      if (problem) {
        toast({ text: problem, icon: "error" });
        return;
      }
    }
    setSaving(true);
    try {
      const updated = await api.updateBudget(tripId, { contingency_pct: pct, stay_budget_per_night: stay.trim() || null, transport_allowance_per_day: transport.trim() || null });
      c.setData(updated);
      setDraft(null);
      toast({ text: "Budget settings saved. Totals recalculated.", icon: "savings" });
    } catch (e) {
      toast({ text: formatApiError(e), icon: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card p-5">
          <p className="label text-slate-600">Planning total</p><p className="mt-2 text-3xl font-extrabold">{money(d.planning_total, cur)}</p>
          <p className="text-xs text-slate-600">Range {range(d.estimate.min, d.estimate.max, cur)} • incl. {d.contingency.pct}% contingency</p>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 }} className="card p-5">
          <p className="label text-slate-600">Budget</p><p className="mt-2 text-3xl font-extrabold">{d.budget.amount ? money(d.budget.amount, cur) : "Not set"}</p>
          {d.budget.amount && <>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-sky"><motion.div className={`h-full rounded-full ${d.budget.status === "exceeded" ? "bg-coral-deep" : d.budget.status === "near" ? "bg-amber-500" : "bg-mint"}`} initial={{ width: 0 }} animate={{ width: `${Math.min(100, ratio)}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} /></div>
            <p className="mt-1 text-xs text-slate-600">{d.complete ? `${ratio}% used` : `At least ${ratio}% used · some prices unknown`}</p></>}
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }} className="card p-5">
          <p className="label text-slate-600">Per traveller</p><p className="mt-2 text-3xl font-extrabold">{money(d.per_traveller.largest_share, cur)}</p>
          {d.budget.status === "exceeded" ? <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-coral-wash px-2 py-0.5 text-[11px] font-bold text-coral-deep"><Icon name="warning" className="!text-[13px]" aria-hidden="true" />Over by {money(d.budget.excess, cur)}</span>
            : d.budget.status === "near" ? <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">Close to budget</span>
            : <span className="badge-mint mt-1"><Icon name="check_circle" className="!text-[13px]" aria-hidden="true" />{d.per_traveller.travellers} traveller{d.per_traveller.travellers > 1 ? "s" : ""}</span>}
        </motion.div>
      </div>

      {d.alerts.length > 0 && (
        <div role="alert" className="space-y-2">{d.alerts.map((a) => <p key={a.id} className={`flex items-start gap-2 rounded-xl p-3 text-sm ${a.severity === "error" ? "bg-coral-wash text-coral-deep" : "bg-amber-50 text-amber-800"}`}><Icon name="warning" className="mt-0.5 shrink-0 !text-[16px]" aria-hidden="true" /><span>{a.message}</span></p>)}</div>
      )}
      {!d.complete && <p className="flex items-start gap-2 rounded-xl bg-sky p-3 text-[13px] text-body"><Icon name="info" className="mt-0.5 shrink-0 !text-[16px]" aria-hidden="true" /><span>{d.incomplete_items.length} item(s) have no price, so the total may be higher.</span></p>}
      {notEntered && <p className="flex items-start gap-2 rounded-xl bg-sky p-3 text-[13px] text-body"><Icon name="info" className="mt-0.5 shrink-0 !text-[16px]" aria-hidden="true" /><span>No {notEntered} entered, so the total leaves this out.</span></p>}
      <p className="text-[12px] text-slate-600"><b>Price sources:</b> curated = checked by our team · estimate = an estimate, or on a live city an entry fee listed on OpenStreetMap (not checked) · unavailable = price unknown, not in the total · traveller input = your own figures.</p>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section aria-label="Cost breakdown by category" className="card p-6">
          <h2 className="font-semibold">By category</h2>
          <div className="relative mx-auto mt-4 h-52 w-52">
            <svg viewBox="0 0 180 180" role="img" aria-label="Cost breakdown donut chart by category" className="h-full w-full -rotate-90">
              <circle cx="90" cy="90" r={R} fill="none" stroke="#eff4ff" strokeWidth="22" />
              {segs.map((s, i) => (
                <motion.circle key={s.category} cx="90" cy="90" r={R} fill="none" stroke={catColor[s.category] ?? "#475569"}
                  strokeDashoffset={-s.off * C} initial={{ strokeDasharray: `0 ${C}` }}
                  animate={{ strokeDasharray: `${Math.max(0, s.f * C - 2)} ${C}`, strokeWidth: hover === s.category ? 30 : 22, opacity: hover && hover !== s.category ? 0.35 : 1 }}
                  transition={{ duration: 0.8, delay: i * 0.1 }} onMouseEnter={() => setHover(s.category)} onMouseLeave={() => setHover(null)} className="cursor-pointer" />
              ))}
            </svg>
            <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
              <AnimatePresence mode="wait">
                <motion.div key={active?.category ?? "t"} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
                  <p className="text-xs font-semibold capitalize text-slate-600">{active?.category ?? "Total (max)"}</p>
                  <p className="text-xl font-extrabold">{money(active ? active.max : rawTotalMax, cur)}</p>
                  {active && <p className="text-[11px] text-slate-600">{Math.round(active.f * 100)}% • {active.label}</p>}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
          <ul className="mt-6 space-y-2">
            {d.by_category.map((x) => (
              <li key={x.category} onMouseEnter={() => setHover(x.category)} onMouseLeave={() => setHover(null)} className={`flex items-center gap-3 rounded-xl p-2 transition ${hover === x.category ? "bg-canvas" : ""}`}>
                <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white" style={{ background: catColor[x.category] ?? "#475569" }}><Icon name={categoryIcon[x.category] ?? "category"} className="!text-[18px]" /></span>
                <span className="min-w-0 flex-1 text-sm font-semibold capitalize">{x.category}<span className="ml-2 text-[11px] font-normal text-slate-600">{x.label.replace("_", " ")}</span></span>
                <span className="shrink-0 text-right text-sm font-bold">{range(x.min, x.max, cur)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-label="Cost breakdown by day" className="card p-6">
          <h2 className="font-semibold">By day</h2>
          <div className="mt-4 space-y-2">
            {d.by_day.map((x) => {
              const isOpen = openDay === x.day_number;
              const panelId = `cost-day-${x.day_number}`;
              return (
                <div key={x.day_number} className="rounded-xl border border-hair">
                  <button type="button" aria-expanded={isOpen} aria-controls={isOpen ? panelId : undefined} onClick={() => setOpenDay(isOpen ? null : x.day_number)} className="flex min-h-[44px] w-full items-center gap-3 rounded-xl p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep">
                    <span className="shrink-0 rounded-lg bg-slate px-2 py-0.5 text-[11px] font-bold text-white">Day {x.day_number}</span>
                    <div className="min-w-0 flex-1"><div className="h-1.5 overflow-hidden rounded-full bg-sky"><motion.div className="h-full rounded-full bg-coral" initial={{ width: 0 }} animate={{ width: `${(parseFloat(x.max) / maxDay) * 100}%` }} transition={{ duration: 0.8 }} /></div></div>
                    <span className="shrink-0 text-sm font-bold">{range(x.min, x.max, cur)}</span>
                    <motion.span aria-hidden="true" animate={{ rotate: isOpen ? 180 : 0 }}><Icon name="expand_more" className="text-slate-600" /></motion.span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div id={panelId} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden px-4 pb-3 text-[13px] text-body">
                        Contingency share: <b>{money(x.contingency_share, cur)}</b>. See the Day-by-Day tab for each stop&apos;s price.
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <form aria-label="Budget settings" onSubmit={(e) => { e.preventDefault(); save(); }} className="card p-5">
        <div className="flex flex-wrap items-center gap-4">
          <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-coral-wash text-coral-deep"><Icon name="tune" /></span>
          <div className="min-w-0 flex-1"><p className="font-semibold">Budget settings</p><p className="text-xs text-slate-600">Saved to the trip; the server recalculates every total.</p></div>
          <motion.button type="submit" whileTap={{ scale: 0.95 }} disabled={saving} className="btn-primary min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep focus-visible:ring-offset-2 disabled:opacity-60 sm:min-h-[38px]">{saving ? "Saving…" : "Save settings"}</motion.button>
        </div>
        <div className="mt-5 grid gap-5 sm:grid-cols-3">
          <label><span className="flex justify-between text-sm font-semibold">Contingency <b className="text-coral-deep">{pct}%</b></span>
            <input type="range" min={0} max={50} value={pct} onChange={(e) => updateDraft({ pct: +e.target.value })} className="mt-2 min-h-[44px] w-full accent-coral-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep sm:min-h-0" /></label>
          <label><span className="text-sm font-semibold">Stay budget per night ({cur})</span>
            <input type="number" min={0} max={SETTING_MAX} step="any" value={stay} onChange={(e) => updateDraft({ stay: e.target.value })} placeholder="Optional" className="input mt-1.5 !min-h-[44px] sm:!h-10 sm:!min-h-0" /></label>
          <label><span className="text-sm font-semibold">Transport allowance per day ({cur})</span>
            <input type="number" min={0} max={SETTING_MAX} step="any" value={transport} onChange={(e) => updateDraft({ transport: e.target.value })} placeholder="Optional" className="input mt-1.5 !min-h-[44px] sm:!h-10 sm:!min-h-0" /></label>
        </div>
      </form>

      <TransportCard tripId={tripId} chosen={d.settings.intercity ?? null} currency={cur} onCosts={c.setData} />
    </div>
  );
}
