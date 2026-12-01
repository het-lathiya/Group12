"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { useToast } from "@/components/fx";
import { useTrip } from "@/components/shell";
import { Empty, ErrorBox, LoadingCards } from "@/components/states";
import { Icon } from "@/components/ui";
import { api, ApiError, formatApiError } from "@/lib/api";
import { useLoad } from "@/lib/session";

export default function Versions() {
  const { tripId, trip, reloadTrip } = useTrip();
  const toast = useToast();
  const v = useLoad(() => api.versions(tripId), [tripId]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const list = [...(v.data ?? [])].sort((a, b) => b.version_no - a.version_no);

  const handleErr = (e: unknown) => {
    const a = e as ApiError;
    if (a.code === "STALE_PLAN") {
      reloadTrip();
      v.reload();
      toast({ text: "Plan changed elsewhere. Reloaded the latest revision — please try again.", icon: "error" });
    } else {
      toast({ text: formatApiError(e), icon: "error" });
    }
  };

  const save = async () => {
    if (!name.trim() || !trip) return;
    setBusy("save");
    try {
      await api.saveVersion(tripId, name.trim(), trip.plan_revision);
      setName("");
      toast({ text: "Version saved", icon: "bookmark_add" });
      v.reload(); reloadTrip();
    } catch (e) { handleErr(e); } finally { setBusy(null); }
  };

  const restore = async (id: string, no: number) => {
    if (!trip) return;
    if (!confirm(`Restore version ${no}? The current plan is kept as a version too.`)) return;
    setBusy(id);
    try {
      await api.restoreVersion(tripId, id, trip.plan_revision);
      toast({ text: `Restored version ${no}`, icon: "restore" });
      v.reload(); reloadTrip();
    } catch (e) { handleErr(e); } finally { setBusy(null); }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-xl font-bold">Version history</h2><p className="text-sm text-slate-600">Every generation and edit is kept. Restore any version.</p></div>
        <form onSubmit={(e) => { e.preventDefault(); save(); }} className="flex w-full gap-2 sm:w-auto">
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Name this version" aria-label="Version name" className="input !min-h-[44px] min-w-0 flex-1 sm:!h-10 sm:!min-h-0 sm:!w-52 sm:flex-none" />
          <button type="submit" disabled={!name.trim() || busy !== null || !trip?.has_itinerary} className="btn-primary min-h-[44px] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep focus-visible:ring-offset-2 disabled:opacity-50"><Icon name="bookmark_add" aria-hidden="true" />Save</button>
        </form>
      </div>
      {v.error ? <div className="mt-6"><ErrorBox error={v.error} onRetry={v.reload} /></div> : v.loading ? <div role="status" aria-label="Loading version history" className="mt-6"><LoadingCards n={4} h="h-20" /></div> : list.length === 0 ? (
        <div className="mt-6"><Empty icon="history" title="No versions yet" text="Versions appear after the first itinerary is generated." /></div>
      ) : (
        <ol aria-label="Version history list" className="relative ml-3.5 mt-6 space-y-3 border-l-2 border-dashed border-line pl-5">
          <AnimatePresence initial={false}>
            {list.map((x, i) => {
              const current = i === 0;
              const ai = x.reason === "generation" || x.reason === "regeneration" || x.reason === "fallback";
              const icon = ai ? "auto_awesome" : x.reason === "restore" ? "restore" : (x.kind === "named" || x.name) ? "bookmark" : "edit";
              return (
                <motion.li key={x.id} layout initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="card relative flex flex-wrap items-center gap-3 p-4 sm:gap-4">
                  <span aria-hidden="true" className={`absolute -left-[27px] top-6 h-3 w-3 rounded-full ring-4 ring-canvas ${current ? "bg-coral-deep" : "bg-line"}`} />
                  <span aria-hidden="true" className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${ai ? "bg-coral-wash text-coral-deep" : "bg-sky text-slate"}`}><Icon name={icon} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-semibold">v{x.version_no} • {x.name ?? x.reason.replace(/_/g, " ")}</p>
                    <p className="text-xs text-slate-600">{x.kind.replace(/_/g, " ")} • {x.reason.replace(/_/g, " ")} • {new Date(x.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                      {x.validation_summary.warnings + x.validation_summary.errors > 0 && ` • ${x.validation_summary.errors} errors, ${x.validation_summary.warnings} warnings`}</p>
                  </div>
                  {current ? <span className="badge-mint shrink-0">Latest</span> : (
                    <motion.button type="button" whileTap={{ scale: 0.95 }} disabled={busy !== null || !trip} onClick={() => restore(x.id, x.version_no)} aria-label={`Restore version ${x.version_no}`} className="btn-soft min-h-[44px] shrink-0 !text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep focus-visible:ring-offset-2 disabled:opacity-50">
                      {busy === x.id ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-coral/30 border-t-coral-deep" /> : <Icon name="restore" className="!text-[15px]" aria-hidden="true" />}Restore
                    </motion.button>
                  )}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ol>
      )}
    </div>
  );
}
