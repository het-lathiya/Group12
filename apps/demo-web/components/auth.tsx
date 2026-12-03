"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ConfigErrorScreen } from "@/components/states";
import { Icon, Logo } from "@/components/ui";
import { destinations } from "@/lib/data";
import { supabase, supabaseConfigError } from "@/lib/api";
import {
  CHECK_EMAIL, CONFIRM_FIRST, EMAIL_MESSAGE, PASSWORD_CHECK_LABELS, SEND_FAILED,
  authErrorKind, checkEmail, passwordChecks, validatePassword,
} from "@/lib/validation";

function nextPath() {
  const n = new URLSearchParams(window.location.search).get("next");
  // Browsers treat "\" like "/" and drop tabs and newlines, which would turn "/\evil" into "//evil".
  return n && n.startsWith("/") && !n.startsWith("//") && !/[\\\u0000-\u001f\u007f]/.test(n) ? n : "/dashboard/";
}

const slides = [
  { ...destinations[4], place: "Explore a day-by-day itinerary", meta: "Destination inspiration • Manali", tip: "Review source citations and validation findings" },
  { ...destinations[0], place: "Review your stops in Jaipur", meta: "Destination inspiration • Jaipur", tip: "Move, remove or lock stops in your draft" },
  { ...destinations[3], place: "Start with your trip details", meta: "Destination inspiration • Kerala", tip: "Confirm dates, travellers, interests and budget" },
  { ...destinations[1], place: "Keep an itinerary version", meta: "Destination inspiration • Goa", tip: "Save a version before revising your plan" },
];

const item = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0 } };

/** Seconds a "Resend confirmation email" button waits after each send (RUN-147). */
export const RESEND_COOLDOWN_S = 60;

/** The live checklist under a new-password field; each requirement turns green when met. */
export function PasswordChecklist({ password, id }: { password: string; id?: string }) {
  const checks = passwordChecks(password);
  return (
    <ul id={id} aria-label="Password requirements" className="mt-2 space-y-1 text-[12px]">
      {PASSWORD_CHECK_LABELS.map(([key, label]) => (
        <li key={key} data-met={checks[key]} className={`flex items-center gap-1.5 font-semibold ${checks[key] ? "text-mint" : "text-muted"}`}>
          <Icon name={checks[key] ? "check_circle" : "radio_button_unchecked"} className="!text-[14px]" fill={checks[key]} />
          {label}<span className="sr-only">{checks[key] ? " (met)" : " (not met yet)"}</span>
        </li>
      ))}
    </ul>
  );
}
/** Supabase answers a disabled or unknown provider with "Unsupported provider: provider is not enabled". */
export const GOOGLE_UNAVAILABLE = "Google sign-in is not available right now. Use email and password.";
function googleError(message: string) {
  return /provider is not enabled|unsupported provider/i.test(message) ? GOOGLE_UNAVAILABLE : "Couldn't start Google sign-in. Try again, or use email and password.";
}

/** Supabase's public auth settings list the enabled providers; a failed check does not block the redirect. */
async function googleEnabled(): Promise<boolean> {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim().replace(/\/+$/, "");
    const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim() } });
    if (!res.ok) return true;
    const body = (await res.json()) as { external?: Record<string, boolean> };
    return body.external?.google !== false;
  } catch {
    return true;
  }
}

function GoogleG() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 48 48" className="h-[18px] w-[18px] shrink-0">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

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
  const [googleBusy, setGoogleBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [name, setName] = useState("");
  // The address waiting for confirmation, which the resend button sends to (RUN-147).
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [resendBusy, setResendBusy] = useState(false);
  const navTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const emailCheck = checkEmail(email);
  const emailOk = emailCheck.ok;
  const emailProblem = emailCheck.suggestion ? `Did you mean ${emailCheck.suggestion}?` : EMAIL_MESSAGE;

  const triggerShake = () => setShaking(true);

  useEffect(() => { const t = setInterval(() => setSlide((x) => (x + 1) % slides.length), 4500); return () => clearInterval(t); }, []);
  useEffect(() => () => { if (navTimer.current) clearTimeout(navTimer.current); }, []);
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((x) => x - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  useEffect(() => {
    let on = true;
    supabase().auth.getSession().then(({ data }) => { if (on && data.session) router.replace(nextPath()); });
    return () => { on = false; };
  }, [router]);

  /** Sign-up without a session, or an address that may already have an account: the same answer. */
  const awaitConfirmation = (address: string, sent: boolean) => {
    setInfo(CHECK_EMAIL);
    setPendingEmail(address);
    if (sent) setCooldown(RESEND_COOLDOWN_S);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null); setInfo(null); setPendingEmail(null);
    const address = emailCheck.email;
    const problem = !emailOk ? emailProblem : up ? validatePassword(pw, address) : pw.length < 8 ? "Password must be at least 8 characters." : null;
    if (problem) {
      triggerShake();
      setErr(problem);
      return;
    }
    setLoading(true);
    try {
      if (up) {
        const { data, error } = await supabase().auth.signUp({
          email: address,
          password: pw,
          options: { data: { display_name: name.trim() || undefined }, emailRedirectTo: `${window.location.origin}/dashboard/` },
        });
        if (error) throw error;
        if (!data.session) { setLoading(false); awaitConfirmation(address, true); return; }
      } else {
        const { error } = await supabase().auth.signInWithPassword({ email: address, password: pw });
        if (error) throw error;
      }
      setLoading(false); setDone(true);
      navTimer.current = setTimeout(() => router.replace(nextPath()), 600);
    } catch (e2) {
      setLoading(false);
      const message = e2 instanceof Error ? e2.message : "";
      const kind = authErrorKind(message);
      // Never reveal whether an address already has an account.
      if (up && kind === "exists") { awaitConfirmation(address, false); return; }
      triggerShake();
      if (kind === "unconfirmed") { setErr(CONFIRM_FIRST); setPendingEmail(address); return; }
      if (kind === "send_failed") { setErr(SEND_FAILED); if (up) setPendingEmail(address); return; }
      // A password Supabase still finds weak shows its own message.
      setErr(message || (up ? "Sign-up failed." : "Sign-in failed."));
    }
  };

  const resend = async () => {
    if (!pendingEmail || cooldown > 0) return;
    setResendBusy(true);
    try {
      const { error } = await supabase().auth.resend({ type: "signup", email: pendingEmail, options: { emailRedirectTo: `${window.location.origin}/dashboard/` } });
      if (error) throw error;
      setErr(null);
      setInfo("Confirmation email sent again. Check your inbox and Spam.");
      setCooldown(RESEND_COOLDOWN_S);
    } catch (e2) {
      const message = e2 instanceof Error ? e2.message : "";
      setInfo(null);
      setErr(authErrorKind(message) === "send_failed" || !message ? SEND_FAILED : message);
    } finally {
      setResendBusy(false);
    }
  };

  /** On success the browser leaves for Google, so the button stays busy; the return page picks up the session. */
  const signInWithGoogle = async () => {
    setErr(null); setInfo(null);
    setGoogleBusy(true);
    try {
      if (!(await googleEnabled())) { setErr(GOOGLE_UNAVAILABLE); setGoogleBusy(false); return; }
      const { error } = await supabase().auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}${nextPath()}` } });
      if (error) { setErr(googleError(error.message)); setGoogleBusy(false); }
    } catch (e2) {
      setErr(googleError(e2 instanceof Error ? e2.message : ""));
      setGoogleBusy(false);
    }
  };

  const sendReset = async () => {
    setErr(null); setInfo(null);
    if (!emailOk) { triggerShake(); setErr(email.trim() ? emailProblem : "Enter your email above to receive a password reset link."); return; }
    setResetBusy(true);
    try {
      const { error } = await supabase().auth.resetPasswordForEmail(emailCheck.email, {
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
      {/* animated background blobs */}
      <motion.div aria-hidden className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-coral/20 blur-3xl" animate={{ x: [0, 60, 0], y: [0, 40, 0] }} transition={{ duration: 14, repeat: Infinity }} />
      <motion.div aria-hidden className="pointer-events-none absolute -bottom-40 left-1/4 h-96 w-96 rounded-full bg-mint/15 blur-3xl" animate={{ x: [0, -50, 0], y: [0, -30, 0] }} transition={{ duration: 16, repeat: Infinity }} />

      <div className="relative flex flex-col px-6 py-6 md:px-12">
        <Logo />
        <motion.div key={mode} initial="hidden" animate="show" transition={{ staggerChildren: 0.07, delayChildren: 0.1 }} className="mx-auto w-full max-w-sm pt-10 pb-8 lg:pt-20 lg:pb-12">
          <motion.div variants={item} className="mb-6 inline-flex rounded-full bg-sky p-1 text-xs font-semibold">
            {[["in", "Sign in", "/sign-in"], ["up", "Sign up", "/sign-up"]].map(([m, l, h]) => (
              <Link key={m} href={h + "/"} className={`relative flex min-h-[44px] items-center rounded-full px-4 py-1.5 sm:min-h-0 ${mode === m ? "text-white" : "text-muted"}`}>
                {mode === m && <motion.span layoutId="authtab" className="absolute inset-0 rounded-full bg-slate" />}
                <span className="relative">{l}</span>
              </Link>
            ))}
          </motion.div>

          <motion.h1 variants={item} className="text-[32px] font-extrabold leading-10 tracking-tight">
            {up ? "Create your account" : <>Welcome back <motion.span className="inline-block origin-[70%_70%]" animate={{ rotate: [0, 18, -8, 18, 0] }} transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 2.5 }}>👋</motion.span></>}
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
                <input name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-describedby={emailCheck.suggestion ? "email-suggestion" : undefined} className="input pl-11 pr-10" placeholder="you@example.com" />
              </AuthInputField>
            </motion.label>
            {emailCheck.suggestion && (
              <p id="email-suggestion" className="-mt-2 text-xs font-semibold text-coral-deep">
                Did you mean{" "}
                <button type="button" onClick={() => { setEmail(emailCheck.suggestion!); setErr(null); }} className="min-h-[44px] underline sm:min-h-0">{emailCheck.suggestion}</button>?
              </p>
            )}
            <motion.div variants={item} className="block">
              <div className="flex items-center justify-between">
                <label htmlFor="auth-password" className="label text-muted">Password</label>
                {!up && (
                  <button type="button" disabled={resetBusy} onClick={sendReset} className="min-h-[44px] px-1 text-xs font-semibold text-coral hover:underline disabled:opacity-50 sm:min-h-0">
                    {resetBusy ? "Sending…" : "Forgot?"}
                  </button>
                )}
              </div>
              <AuthInputField
                icon="lock"
                right={
                  <button type="button" onClick={() => setShow((x) => !x)} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted hover:text-slate" aria-label={show ? "Hide password" : "Show password"}>
                    <AnimatePresence mode="wait" initial={false}><motion.span key={String(show)} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} className="block"><Icon name={show ? "visibility_off" : "visibility"} /></motion.span></AnimatePresence>
                  </button>
                }
              >
                <input id="auth-password" name="password" autoComplete={up ? "new-password" : "current-password"} value={pw} onChange={(e) => setPw(e.target.value)} type={show ? "text" : "password"} aria-describedby={up ? "password-requirements" : undefined} className="input pl-11 pr-11" placeholder="At least 8 characters" />
              </AuthInputField>
              {up && <PasswordChecklist password={pw} id="password-requirements" />}
            </motion.div>

            <AnimatePresence>
              {(err || info) && (
                <motion.p role={err ? "alert" : "status"} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                  className={`flex items-start gap-2 rounded-xl p-3 text-[13px] ${err ? "bg-coral-wash text-coral-deep" : "bg-mint-wash text-mint"}`}>
                  <Icon name={err ? "error" : "mark_email_read"} className="!text-[16px]" />{err ?? info}
                </motion.p>
              )}
            </AnimatePresence>
            {pendingEmail && (
              <button type="button" onClick={resend} disabled={resendBusy || cooldown > 0} className="btn-soft min-h-[44px] w-full disabled:opacity-60">
                <Icon name="forward_to_inbox" className="!text-[16px]" />
                {resendBusy ? "Sending…" : cooldown > 0 ? `Resend confirmation email (${cooldown} s)` : "Resend confirmation email"}
              </button>
            )}
            <motion.button variants={item} whileHover={{ scale: loading || done ? 1 : 1.02 }} whileTap={{ scale: 0.97 }} disabled={loading || done || googleBusy}
              className={`btn-primary relative w-full overflow-hidden !py-3 ${done ? "!bg-mint !shadow-none" : ""}`}>
              <AnimatePresence mode="wait" initial={false}>
                {loading ? (
                  <motion.span key="l" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="flex items-center gap-2">
                    <motion.span animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }} className="block h-4 w-4 rounded-full border-2 border-white/40 border-t-white" />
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
          <motion.button type="button" variants={item} whileHover={{ y: googleBusy ? 0 : -2 }} whileTap={{ scale: 0.98 }} disabled={googleBusy || loading || done} onClick={signInWithGoogle}
            className="flex min-h-[44px] w-full items-center justify-center gap-3 rounded-xl border border-[#747775] bg-white px-4 py-3 text-sm font-semibold text-[#1f1f1f] hover:bg-[#f8f9fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2 disabled:opacity-60">
            {googleBusy ? (
              <span className="flex items-center gap-2"><span aria-hidden="true" className="block h-4 w-4 animate-spin rounded-full border-2 border-[#747775]/30 border-t-[#4285F4]" />Redirecting to Google…</span>
            ) : (
              <span className="flex items-center gap-3"><GoogleG />Continue with Google</span>
            )}
          </motion.button>
          <motion.p variants={item} className="mt-3 text-center text-xs text-muted">
            By continuing you agree to the <Link href="/terms/" className="font-semibold text-coral-deep underline">Terms</Link> and <Link href="/privacy/" className="font-semibold text-coral-deep underline">Privacy</Link>.
          </motion.p>
          <motion.p variants={item} className="mt-8 text-center text-sm text-body">
            {up ? "Already have an account? " : "New to TripBook? "}
            <Link href={up ? "/sign-in/" : "/sign-up/"} className="font-semibold text-coral-deep hover:underline">{up ? "Sign in" : "Create one"}</Link>
          </motion.p>
        </motion.div>
      </div>

      {/* right: rotating destination slideshow */}
      <div className="relative hidden overflow-hidden lg:block">
        <AnimatePresence initial={false}>
          <motion.img key={cur.name} src={cur.img ?? undefined} alt="" initial={{ opacity: 0, scale: 1.12 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
            transition={{ opacity: { duration: 1 }, scale: { duration: 6, ease: "linear" } }} className="absolute inset-0 h-full w-full object-cover" />
        </AnimatePresence>
        <div className="absolute inset-0 bg-gradient-to-t from-slate/80 via-slate/10 to-slate/30" />

        <motion.div animate={{ y: [0, -10, 0] }} transition={{ duration: 5, repeat: Infinity }} className="glass absolute right-10 top-10 rounded-2xl px-4 py-3 shadow-xl">
          <p className="flex items-center gap-1 text-[11px] font-bold text-coral"><Icon name="auto_awesome" className="!text-[14px]" />Planning features</p>
          <AnimatePresence mode="wait"><motion.p key={cur.tip} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="text-sm font-bold">{cur.tip}</motion.p></AnimatePresence>
        </motion.div>
        <motion.div animate={{ y: [0, 8, 0] }} transition={{ duration: 6, repeat: Infinity }} className="glass absolute left-10 top-36 flex items-center gap-2 rounded-full px-3 py-2 shadow-xl">
          <Icon name="edit_note" className="text-coral" />
          <span className="text-xs font-semibold">Generate • edit • review</span>
        </motion.div>

        <div className="absolute bottom-10 left-10 right-10">
          <AnimatePresence mode="wait">
            <motion.div key={cur.place} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.5 }} className="glass rounded-2xl p-5 shadow-2xl">
              <span className="badge-mint"><Icon name="travel_explore" className="!text-[14px]" />Illustration • {cur.name}</span>
              <p className="mt-2 text-lg font-bold">{cur.place}</p>
              <p className="text-sm text-body">{cur.meta}</p>
            </motion.div>
          </AnimatePresence>
          <div className="mt-4 flex justify-center gap-2">
            {slides.map((x, i) => (
              <button key={x.name} onClick={() => setSlide(i)} aria-label={`Show ${x.name}`} className="h-1.5 overflow-hidden rounded-full bg-white/40 transition-all" style={{ width: i === slide ? 32 : 10 }}>
                {i === slide && <motion.span key={slide} className="block h-full bg-white" initial={{ width: 0 }} animate={{ width: "100%" }} transition={{ duration: 4.5, ease: "linear" }} />}
              </button>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
