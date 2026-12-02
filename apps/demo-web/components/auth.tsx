"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ConfigErrorScreen } from "@/components/states";
import { Icon, Logo } from "@/components/ui";
import { destinations } from "@/lib/data";
import { supabase, supabaseConfigError } from "@/lib/api";

function nextPath() {
  const n = new URLSearchParams(window.location.search).get("next");
  return n && n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard/";
}

const slides = [
  { ...destinations[3], place: "Explore a day-by-day itinerary", meta: "Destination inspiration • Manali", tip: "Review source citations and validation findings" },
  { ...destinations[0], place: "Review your stops in Jaipur", meta: "Destination inspiration • Jaipur", tip: "Move, remove or lock stops in your draft" },
  { ...destinations[2], place: "Start with your trip details", meta: "Destination inspiration • Kerala", tip: "Confirm dates, travellers, interests and budget" },
  { ...destinations[1], place: "Keep an itinerary version", meta: "Destination inspiration • Goa", tip: "Save a version before revising your plan" },
];

const item = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0 } };

function strength(p: string) {
  let s = 0;
  if (p.length >= 8) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  return s;
}
const sLabel = ["Too short", "Weak", "Okay", "Good", "Strong"];
const sColor = ["#e2e8f0", "#a82318", "#f59e0b", "#22c55e", "#059669"];

/** Input wrapper with a consistent, vertically centered leading icon slot matching `pl-11`. */
function AuthInputField({ icon, right, children }: { icon: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="relative mt-1.5">
      <span className="pointer-events-none absolute inset-y-0 left-0 flex w-11 items-center justify-center overflow-hidden text-muted">
        <Icon name={icon} />
      </span>
      {children}
      {right}
    </div>
  );
}

export function AuthPage({ mode }: { mode: "in" | "up" }) {
  const configError = supabaseConfigError();
  if (configError) return <ConfigErrorScreen message={configError} />;
  return <AuthForm mode={mode} />;
}

function AuthForm({ mode }: { mode: "in" | "up" }) {
  const router = useRouter();
  const up = mode === "up";
  const [slide, setSlide] = useState(0);
  const [show, setShow] = useState(false);
  const [pw, setPw] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [magic, setMagic] = useState(false);
  const [magicBusy, setMagicBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [name, setName] = useState("");
  const navTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const s = strength(pw);
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const triggerShake = () => setShaking(true);

  useEffect(() => () => { if (navTimer.current) clearTimeout(navTimer.current); }, []);

  useEffect(() => {
    let on = true;
    supabase().auth.getSession().then(({ data }) => { if (on && data.session) router.replace(nextPath()); });
    return () => { on = false; };
  }, [router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null); setInfo(null);
    const trimmedEmail = email.trim();
    if (!emailOk || pw.length < 8) {
      triggerShake();
      setErr(!emailOk ? "Enter a valid email." : "Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    try {
      if (up) {
        const { data, error } = await supabase().auth.signUp({
          email: trimmedEmail,
          password: pw,
          options: { data: { display_name: name.trim() || undefined }, emailRedirectTo: `${window.location.origin}/dashboard/` },
        });
        if (error) throw error;
        if (!data.session) { setLoading(false); setInfo("Account created. Check your email to confirm it, then sign in."); return; }
      } else {
        const { error } = await supabase().auth.signInWithPassword({ email: trimmedEmail, password: pw });
        if (error) throw error;
      }
      setLoading(false); setDone(true);
      navTimer.current = setTimeout(() => router.replace(nextPath()), 600);
    } catch (e2) {
      setLoading(false); triggerShake();
      setErr(e2 instanceof Error ? e2.message : "Sign-in failed.");
    }
  };

  const sendMagic = async () => {
    setErr(null); setInfo(null);
    const trimmedEmail = email.trim();
    if (!emailOk) { triggerShake(); setErr("Enter your email first."); return; }
    setMagicBusy(true);
    try {
      const { error } = await supabase().auth.signInWithOtp({
        email: trimmedEmail,
        options: { emailRedirectTo: `${window.location.origin}/dashboard/`, shouldCreateUser: up },
      });
      if (error) setErr(error.message); else setMagic(true);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Couldn't send magic link.");
    } finally {
      setMagicBusy(false);
    }
  };

  const sendReset = async () => {
    setErr(null); setInfo(null);
    const trimmedEmail = email.trim();
    if (!emailOk) { triggerShake(); setErr("Enter your email above to receive a password reset link."); return; }
    setResetBusy(true);
    try {
      const { error } = await supabase().auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: `${window.location.origin}/profile/`,
      });
      if (error) setErr(error.message);
      else setInfo("Password reset link sent. Check your inbox.");
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Couldn't send reset link.");
    } finally {
      setResetBusy(false);
    }
  };

  const cur = slides[slide];

  return (
    <main className="relative grid min-h-screen overflow-hidden lg:grid-cols-2">
      <div className="relative flex flex-col px-6 py-6 md:px-12">
        <Logo />
        <motion.div key={mode} initial="hidden" animate="show" transition={{ staggerChildren: 0.07, delayChildren: 0.1 }} className="mx-auto w-full max-w-sm pt-10 pb-8 lg:pt-20 lg:pb-12">
          <motion.div variants={item} className="mb-6 inline-flex rounded-full bg-sky p-1 text-xs font-semibold">
            {[["in", "Sign in", "/sign-in"], ["up", "Sign up", "/sign-up"]].map(([m, l, h]) => (
              <Link key={m} href={h + "/"} className={`relative flex min-h-[44px] items-center rounded-full px-4 py-1.5 sm:min-h-0 ${mode === m ? "text-white" : "text-muted"}`}>
                {mode === m && <motion.span layoutId="authtab" className="absolute inset-0 rounded-full bg-ink" />}
                <span className="relative">{l}</span>
              </Link>
            ))}
          </motion.div>

          <motion.h1 variants={item} className="text-[32px] font-extrabold leading-10 tracking-tight">
            {up ? "Create your account" : "Welcome back"}
          </motion.h1>
          <motion.p variants={item} className="mt-2 text-sm text-body">{up ? "Save your trips and revisit itinerary versions." : "Sign in to continue planning your trips."}</motion.p>

          <motion.form onSubmit={submit} noValidate animate={shaking ? { x: [0, -10, 10, -6, 6, 0] } : { x: 0 }}
            onAnimationComplete={() => shaking && setShaking(false)} transition={{ duration: 0.4 }} className="mt-8 space-y-4">
            {up && (
              <motion.label variants={item} className="block"><span className="label text-muted">Full name</span>
                <AuthInputField icon="person">
                  <input name="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="input pl-11" placeholder="Your name" />
                </AuthInputField>
              </motion.label>
            )}
            <motion.label variants={item} className="block"><span className="label text-muted">Email</span>
              <AuthInputField
                icon="mail"
                right={
                  <AnimatePresence>{emailOk && (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="pointer-events-none absolute inset-y-0 right-0 flex w-10 items-center justify-center text-mint"><Icon name="check_circle" fill /></motion.span>
                  )}</AnimatePresence>
                }
              >
                <input name="email" type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); if (magic) setMagic(false); }} className="input pl-11 pr-10" placeholder="you@example.com" />
              </AuthInputField>
            </motion.label>
            <motion.div variants={item} className="block">
              <div className="flex items-center justify-between">
                <label htmlFor="auth-password" className="label text-muted">Password</label>
                {!up && (
                  <button type="button" disabled={resetBusy} onClick={sendReset} className="min-h-[44px] px-1 text-xs font-semibold text-moss hover:underline disabled:opacity-50 sm:min-h-0">
                    {resetBusy ? "Sending…" : "Forgot?"}
                  </button>
                )}
              </div>
              <AuthInputField
                icon="lock"
                right={
                  <button type="button" onClick={() => setShow((x) => !x)} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted hover:text-ink" aria-label={show ? "Hide password" : "Show password"}>
                    <AnimatePresence mode="wait" initial={false}><motion.span key={String(show)} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} className="block"><Icon name={show ? "visibility_off" : "visibility"} /></motion.span></AnimatePresence>
                  </button>
                }
              >
                <input id="auth-password" name="password" autoComplete={up ? "new-password" : "current-password"} value={pw} onChange={(e) => setPw(e.target.value)} type={show ? "text" : "password"} className="input pl-11 pr-11" placeholder="At least 8 characters" />
              </AuthInputField>
              <AnimatePresence>
                {up && pw && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                    <div className="mt-2 grid grid-cols-4 gap-1">
                      {[0, 1, 2, 3].map((i) => <motion.span key={i} className="h-1.5 rounded-full" animate={{ backgroundColor: i < s ? sColor[s] : "#e2e8f0" }} />)}
                    </div>
                    <p className="mt-1 text-[11px] font-semibold" style={{ color: sColor[s] === "#e2e8f0" ? "#64748b" : sColor[s] }}>{sLabel[s]}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            <AnimatePresence>
              {(err || info) && (
                <motion.p role={err ? "alert" : "status"} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                  className={`flex items-start gap-2 rounded-xl p-3 text-[13px] ${err ? "bg-danger-wash text-danger" : "bg-mint-wash text-mint"}`}>
                  <Icon name={err ? "error" : "mark_email_read"} className="!text-[16px]" />{err ?? info}
                </motion.p>
              )}
            </AnimatePresence>
            <motion.button variants={item} whileHover={{ scale: loading || done ? 1 : 1.02 }} whileTap={{ scale: 0.97 }} disabled={loading || done}
              className={`btn-primary relative w-full overflow-hidden !py-3 ${done ? "!bg-mint !text-white" : ""}`}>
              <AnimatePresence mode="wait" initial={false}>
                {loading ? (
                  <motion.span key="l" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="flex items-center gap-2">
                    <motion.span animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }} className="block h-4 w-4 rounded-full border-2 border-ink/25 border-t-ink" />
                    {up ? "Creating account…" : "Signing in…"}
                  </motion.span>
                ) : done ? (
                  <motion.span key="d" initial={{ scale: 0 }} animate={{ scale: 1 }} className="flex items-center gap-2"><Icon name="check_circle" fill />You&apos;re in!</motion.span>
                ) : (
                  <motion.span key="i" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="flex items-center gap-2">
                    {up ? "Create account" : "Sign in"}<Icon name="arrow_forward" className="!text-[16px]" />
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </motion.form>

          <motion.div variants={item} className="my-6 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></motion.div>
          <motion.button type="button" variants={item} whileHover={{ y: magicBusy ? 0 : -2 }} whileTap={{ scale: 0.98 }} disabled={magicBusy || loading || done} onClick={sendMagic}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-line bg-white py-3 text-sm font-semibold hover:bg-canvas disabled:opacity-60">
            <AnimatePresence mode="wait" initial={false}>
              {magicBusy ? (
                <motion.span key="b" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2 text-muted">Sending magic link…</motion.span>
              ) : magic ? (
                <motion.span key="m" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2 text-mint"><Icon name="mark_email_read" />Magic link sent. Check your inbox</motion.span>
              ) : (
                <motion.span key="n" exit={{ opacity: 0 }} className="flex items-center gap-2"><Icon name="auto_awesome" className="text-moss" />Continue with magic link</motion.span>
              )}
            </AnimatePresence>
          </motion.button>
          <motion.p variants={item} className="mt-8 text-center text-sm text-body">
            {up ? "Already have an account? " : "New to TripBook? "}
            <Link href={up ? "/sign-in/" : "/sign-up/"} className="font-semibold text-moss-deep hover:underline">{up ? "Sign in" : "Create one"}</Link>
          </motion.p>
        </motion.div>
      </div>

      {/* right: destination photos the visitor can switch */}
      <div className="relative m-3 hidden overflow-hidden rounded-3xl bg-ink lg:block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cur.img.replace("w=800", "w=1600")} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-x-6 bottom-6 rounded-2xl bg-white p-6">
          <p className="text-2xl font-extrabold tracking-tight">{cur.place}</p>
          <p className="mt-1 text-body">{cur.tip}</p>
          <p className="mt-3 text-sm text-muted">{cur.meta}</p>
          <div className="-ml-4 mt-1 flex">
            {slides.map((x, i) => (
              <button key={x.name} type="button" onClick={() => setSlide(i)} aria-label={`Show ${x.name}`} aria-pressed={i === slide} className="grid h-11 w-11 place-items-center rounded-full">
                <span className={`h-3 rounded-full ${i === slide ? "w-6 bg-moss" : "w-3 bg-field"}`} />
              </button>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
