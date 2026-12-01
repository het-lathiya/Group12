"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useProfile, useTrip } from "@/components/shell";
import { ErrorBox, FullPageSpinner } from "@/components/states";
import { Icon } from "@/components/ui";
import { api, ApiError, formatApiError, type Generation } from "@/lib/api";
import { useLoad } from "@/lib/session";

const steps: [Generation["status"][], string, string][] = [
  [["queued"], "hourglass_top", "Queued"],
  [["running"], "travel_explore", "Finding places & asking the AI"],
  [["validating"], "fact_check", "Validating hours, times & costs"],
  [["repairing"], "build", "Repairing any problems"],
  [["completed"], "check_circle", "Saved your itinerary"],
];
const order: Generation["status"][] = ["queued", "running", "validating", "repairing", "completed"];

export default function Generate() {
  const { tripId, trip, reloadTrip } = useTrip();
  const { setProfile } = useProfile();
  const router = useRouter();
  const me = useLoad(() => api.me(), []);
  const [ack, setAck] = useState(false);
  const [gen, setGen] = useState<Generation | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const auto = useRef(false);
  const mounted = useRef(true);
  const navTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noticeId = useId();
  const acked = !!me.data?.ai_notice_ack_at;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (navTimer.current) clearTimeout(navTimer.current);
    };
  }, []);

  const poll = useCallback(async (g: Generation) => {
    if (!mounted.current) return;
    setGen(g);
    let cur = g;
    while (cur.status !== "completed" && cur.status !== "failed") {
      await new Promise((r) => setTimeout(r, 1500));
      if (!mounted.current) return;
      cur = await api.generation(cur.id);
      if (!mounted.current) return;
      setGen(cur);
    }
    if (cur.status === "completed" && mounted.current) {
      reloadTrip();
      navTimer.current = setTimeout(() => {
        if (mounted.current) router.push(`/trips/${tripId}/itinerary/`);
      }, 900);
    }
  }, [reloadTrip, router, tripId]);

  const start = useCallback(async (mode: "ai" | "rule_based" = "ai") => {
    if (!trip) return;
    setErr(null); setStarting(true); setElapsed(0);
    try {
      if (mode === "ai" && !acked) {
        const updated = await api.updateMe({ ai_notice_acknowledged: true });
        if (!mounted.current) return;
        me.setData(updated);
        setProfile(updated);
      }
      const g = trip.has_itinerary
        ? await api.regenerateItinerary(tripId, trip.plan_revision, mode)
        : await api.startGeneration(tripId, mode);
      if (!mounted.current) return;
      setStarting(false);
      await poll(g);
    } catch (e) {
      if (!mounted.current) return;
      setStarting(false);
      setGen(null);
      if (e instanceof ApiError && e.code === "GENERATION_IN_PROGRESS") {
        const activeId = e.details.find((d) => d.field === "generation_id")?.message;
        if (activeId) {
          try {
            const active = await api.generation(activeId);
            if (mounted.current) { await poll(active); return; }
          } catch {
            // Fall through to showing error message.
          }
        }
        setErr("A generation is already running for this trip. Wait a moment and open the itinerary.");
        return;
      }
      if (e instanceof ApiError && e.code === "STALE_PLAN") {
        reloadTrip();
        setErr("This trip changed elsewhere. Reloaded the latest revision — please try again.");
        return;
      }
      setErr(formatApiError(e));
    }
  }, [acked, me, poll, reloadTrip, setProfile, trip, tripId]);

  // auto-start right after trip creation if the AI notice was accepted before
  useEffect(() => {
    if (auto.current || !me.data || !trip || !tripId) return;
    if (new URLSearchParams(window.location.search).get("start") === "1" && acked && !trip.has_itinerary) {
      const t = setTimeout(() => {
        if (auto.current) return;
        auto.current = true;
        void start("ai");
      }, 0);
      return () => clearTimeout(t);
    }
  }, [me.data, acked, trip, tripId, start]);

  const running = gen && gen.status !== "completed" && gen.status !== "failed";
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [running]);

  if (me.error) return <div className="mx-auto max-w-xl py-4 sm:py-6"><ErrorBox error={me.error} onRetry={me.reload} /></div>;
  if (me.loading || !trip) return <div role="status" aria-label="Loading generation options"><FullPageSpinner /></div>;
  const idx = gen ? order.indexOf(gen.status) : -1;
  const pct = gen?.status === "completed" || gen?.status === "failed" ? 100 : Math.max(8, ((idx + 1) / order.length) * 100);

  return (
    <div className="mx-auto max-w-xl py-4 sm:py-6">
      <motion.div layout className="card p-5 sm:p-8">
        <AnimatePresence mode="wait">
          {!gen && !starting ? (
            <motion.div key="intro" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="text-center">
              <span aria-hidden="true" className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-coral-wash text-coral-deep"><Icon name="auto_awesome" className="!text-[32px]" /></span>
              <h2 className="mt-5 text-2xl font-bold">{trip.has_itinerary ? "Regenerate the whole plan?" : "Build your itinerary"}</h2>
              <p className="mt-2 text-sm text-body">{trip.has_itinerary ? "This replaces the current plan with a new version. Older versions stay in Versions." : "The AI picks places from our curated list. The server then checks every time, travel gap and price."}</p>
              {!acked && (
                <label className="mt-5 flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl bg-canvas p-4 text-left text-[13px] text-body">
                  <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} aria-describedby={noticeId} className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-coral" />
                  <span id={noticeId}><b className="text-slate">AI notice.</b> The plan is written by an AI (Gemini) from curated place data. Times, costs and opening hours are estimates; check them before you travel.</span>
                </label>
              )}
              {err && <p role="alert" className="mt-4 rounded-xl bg-coral-wash p-3 text-left text-sm font-medium text-coral-deep">{err}</p>}
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <motion.button type="button" whileHover={{ scale: acked || ack ? 1.03 : 1 }} whileTap={{ scale: 0.96 }} disabled={!acked && !ack} aria-describedby={!acked ? noticeId : undefined} onClick={() => start("ai")} className="btn-primary !px-6 !py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"><Icon name="auto_awesome" aria-hidden="true" />{trip.has_itinerary ? "Regenerate with AI" : "Generate with AI"}</motion.button>
                <button type="button" onClick={() => start("rule_based")} className="btn-soft !py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep focus-visible:ring-offset-2"><Icon name="rule" className="!text-[16px]" aria-hidden="true" />Quick rule-based plan</button>
              </div>
              {trip.has_itinerary && <Link href={`/trips/${tripId}/itinerary/`} className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-lg px-3 text-sm font-semibold text-body hover:text-slate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep">Back to current plan</Link>}
            </motion.div>
          ) : (
            <motion.div key="run" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="text-center">
              <motion.span aria-hidden="true" animate={gen?.status === "failed" ? {} : { scale: [1, 1.08, 1] }} transition={{ duration: 1.6, repeat: Infinity }}
                className={`mx-auto grid h-16 w-16 place-items-center rounded-2xl ${gen?.status === "failed" ? "bg-coral-deep text-white" : gen?.status === "completed" ? "bg-mint text-white" : "bg-coral-wash text-coral-deep"}`}>
                <Icon name={gen?.status === "failed" ? "error" : gen?.status === "completed" ? "check" : "auto_awesome"} className="!text-[32px]" />
              </motion.span>
              <h2 role={gen?.status === "failed" ? "alert" : undefined} aria-live={gen?.status === "failed" ? "assertive" : "polite"} className="mt-5 text-2xl font-bold">{gen?.status === "failed" ? "Generation failed" : gen?.status === "completed" ? "Your itinerary is ready!" : "Building your itinerary"}</h2>
              <p className="mt-1 text-sm text-body">
                {gen?.status === "failed" ? gen.failure_message ?? "Something went wrong." :
                  gen?.status === "completed" ? `${gen.outcome === "fallback_rule_based" ? "The AI was unavailable, so a rule-based plan was made." : "Validated and saved."} Opening it…` :
                    `Usually 20–60 seconds • ${elapsed}s`}
              </p>
              <div role="progressbar" aria-label="Generation progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} className="mt-6 h-2 overflow-hidden rounded-full bg-sky">
                <motion.div className={`h-full rounded-full ${gen?.status === "failed" ? "bg-coral-deep" : gen?.status === "completed" ? "bg-mint" : "bg-coral"}`}
                  animate={{ width: `${pct}%` }} transition={{ duration: 0.6 }} />
              </div>
              <ul aria-label="Generation steps" className="mt-6 space-y-2 text-left">
                {steps.map(([sts, ic, l], k) => {
                  const done = gen?.status === "completed" || idx > k;
                  const now = idx === k && gen?.status !== "completed" && gen?.status !== "failed";
                  return (
                    <motion.li key={l} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: k * 0.05 }} aria-current={now ? "step" : undefined}
                      className={`flex items-center gap-3 rounded-xl p-3 ${done ? "bg-mint-wash" : now ? "bg-coral-wash" : "bg-canvas"}`}>
                      {now ? <motion.span aria-hidden="true" animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }} className="block h-5 w-5 shrink-0 rounded-full border-2 border-coral/30 border-t-coral-deep" />
                        : <Icon name={done ? "check_circle" : ic} fill={done} className={`shrink-0 ${done ? "text-mint" : "text-body"}`} />}
                      <span className="min-w-0 flex-1 text-sm font-semibold text-body">
                        <span className={done || now ? "text-slate" : "text-body"}>{l}</span>
                        <span className="sr-only"> ({done ? "completed" : now ? "in progress" : "pending"})</span>
                      </span>
                      {sts.includes("validating") && gen && gen.validation_summary && (done || now) && <span className="ml-auto shrink-0 whitespace-nowrap text-[11px] font-medium text-body">{gen.validation_summary.warnings} warnings</span>}
                    </motion.li>
                  );
                })}
              </ul>
              {gen?.status === "failed" && (
                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  {gen.next_action === "retry_rule_based" && <button type="button" onClick={() => { setGen(null); start("rule_based"); }} className="btn-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep focus-visible:ring-offset-2"><Icon name="rule" aria-hidden="true" />Make a rule-based plan</button>}
                  <button type="button" onClick={() => setGen(null)} className="btn-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep focus-visible:ring-offset-2"><Icon name="refresh" className="!text-[16px]" aria-hidden="true" />Try again</button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
