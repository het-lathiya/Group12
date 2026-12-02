"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, Reveal, RotatingWord, Tilt, useTypewriter } from "@/components/fx";
import { TripMap } from "@/components/map";
import { AccountMenu, Footer, Icon, Logo } from "@/components/ui";
import { placePhoto } from "@/lib/api";
import { days, destinations } from "@/lib/data";
import { useSession } from "@/lib/session";

const prompts = [
  { label: "Jaipur with family", city: "Jaipur", note: "with family" },
  { label: "A Mumbai weekend on a budget", city: "Mumbai", note: "A weekend on a budget" },
  { label: "Udaipur lakes and sights", city: "Udaipur", note: "lakes and sights" },
  { label: "Kochi food and museums", city: "Kochi", note: "food and museums" },
];
/** The planner selects a curated `city` or searches for it; `note` prefills "Anything the AI should know?". */
function planUrl(city: string, note = "") {
  return `/trips/new/?${new URLSearchParams(note ? { city, note } : { city })}`;
}
const typed = ["5 days in Manali, love hikes and cafés…", "Weekend in Goa under ₹15,000…", "Heritage walk + street food in Delhi…", "Honeymoon in Udaipur with lake views…"];
const steps = [
  { icon: "edit_note", title: "Choose your trip details", text: "Select a destination, dates, travellers, interests and budget in the trip form." },
  { icon: "auto_awesome", title: "Generate a draft", text: "Create a day-by-day itinerary from available places, with estimated travel times, costs and validation findings." },
  { icon: "edit", title: "Review and edit", text: "Move, retime, remove or lock stops. Review costs and save or restore itinerary versions." },
];
const features = [
  ["Generate a draft", "Choose your destination and preferences, then generate a day-by-day itinerary."],
  ["Edit your stops", "Move, retime, remove and lock stops using the itinerary controls."],
  ["Review costs", "See planning estimates and unknown prices; check details before travelling."],
  ["Keep versions", "Save a version of your itinerary and restore it when you need to."],
  ["Search for a city", "When any-city mode is enabled, search and import a city. Available place data determines whether planning can continue."],
  ["Read the sources", "Inspect place attribution and available guide citations alongside your itinerary."],
];

export default function Home() {
  const router = useRouter();
  const { status } = useSession();
  const [q, setQ] = useState("");
  const ph = useTypewriter(typed);
  const [step, setStep] = useState(0);
  const go = (t: string) => router.push(t.trim() ? `/trips/new/?q=${encodeURIComponent(t.trim())}` : "/trips/new/");
  useEffect(() => { const t = setInterval(() => setStep((s) => (s + 1) % steps.length), 3500); return () => clearInterval(t); }, []);

  return (
    <main className="overflow-x-hidden">
      <header className="sticky top-0 z-40 border-b border-transparent bg-canvas/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 md:px-6">
          <Logo />
          <nav className="hidden gap-6 text-sm font-semibold text-body md:flex">
            <a href="#how" className="hover:text-coral">How it works</a>
            <a href="#places" className="hover:text-coral">Destinations</a>
            <a href="#features" className="hover:text-coral">Features</a>
          </nav>
          {/* Nothing session-specific until the session is known, so the wrong buttons never flash. */}
          <div className="flex min-w-[11rem] items-center justify-end gap-2" aria-busy={status === "loading"}>
            {status === "signed_in" ? (
              <>
                <Link href="/dashboard/" className="btn-dark">Dashboard</Link>
                <AccountMenu />
              </>
            ) : status === "loading" ? null : (
              <>
                <Link href="/sign-in/" className="rounded-xl px-4 py-2 text-sm font-semibold hover:bg-white">Sign in</Link>
                <Link href="/sign-up/" className="btn-dark">Get started</Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="relative mx-auto grid max-w-[1440px] items-center gap-12 px-4 pb-20 pt-10 md:px-6 lg:grid-cols-2 lg:pt-16">
        <div aria-hidden className="pointer-events-none absolute -left-40 -top-40 h-[480px] w-[480px] rounded-full bg-coral/20 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -right-20 top-40 h-[380px] w-[380px] rounded-full bg-mint/15 blur-3xl" />

        <div className="relative">
          <motion.span initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="badge-mint">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mint" />AI itinerary drafts with sources & cost estimates
          </motion.span>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
            className="mt-5 text-[38px] font-extrabold leading-[46px] tracking-[-0.03em] md:text-[60px] md:leading-[68px]">
            Plan your trip to<br />
            <RotatingWord words={["Jaipur", "Mumbai", "Kochi", "Manali", "Udaipur", "Varanasi"]} className="text-coral" />
            <br />step by step.
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }} className="mt-5 max-w-lg text-base leading-relaxed text-body md:text-lg">
            Choose a destination and fill in your trip details. Generate a day-by-day draft, review estimated travel times and costs, then move, remove or lock stops with the editing controls.
          </motion.p>

          <motion.form initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}
            onSubmit={(e) => { e.preventDefault(); go(q); }}
            className="glass group mt-8 flex max-w-xl items-center gap-2 rounded-full p-2 pl-5 shadow-[0_12px_32px_-4px_rgba(15,23,42,0.12)] ring-coral/30 transition focus-within:ring-4">
            <Icon name="auto_awesome" className="text-coral" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={ph} className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none md:text-base" />
            <motion.button whileHover={{ scale: 1.08, rotate: -8 }} whileTap={{ scale: 0.9 }} className="grid h-11 w-11 place-items-center rounded-full bg-coral text-white shadow-[0_8px_20px_-4px_rgba(255,90,54,0.6)]" aria-label="Plan trip">
              <Icon name="arrow_upward" />
            </motion.button>
          </motion.form>
          <div className="mt-4 flex flex-wrap gap-2">
            {prompts.map((p, i) => (
              <motion.button key={p.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 + i * 0.07 }}
                whileHover={{ y: -2 }} onClick={() => router.push(planUrl(p.city, p.note))} className="chip hover:border-coral hover:text-coral">{p.label}</motion.button>
            ))}
          </div>

          <p className="mt-8 max-w-lg text-sm text-muted">Your note can prefill the planner. Confirm the destination, dates and budget in the form; this is not a chat or booking service.</p>
        </div>

        <HeroDemo />
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="bg-white py-20">
        <div className="mx-auto grid max-w-[1440px] items-center gap-12 px-4 md:px-6 lg:grid-cols-2">
          <Reveal>
            <p className="label text-coral">How it works</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">Choose, generate, then review</h2>
            <div className="mt-8 space-y-3">
              {steps.map((s, i) => (
                <button key={s.title} onClick={() => setStep(i)} className={`relative w-full overflow-hidden rounded-2xl border p-5 text-left transition ${step === i ? "border-coral/40 bg-coral-wash/50" : "border-hair hover:bg-canvas"}`}>
                  <div className="flex gap-4">
                    <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl transition ${step === i ? "bg-coral text-white" : "bg-sky text-slate"}`}><Icon name={s.icon} /></span>
                    <div><p className="font-semibold">{i + 1}. {s.title}</p>
                      <AnimatePresence initial={false}>{step === i && (
                        <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden text-sm text-body">{s.text}</motion.p>
                      )}</AnimatePresence>
                    </div>
                  </div>
                  {step === i && <motion.span key={"bar" + step} className="absolute bottom-0 left-0 h-0.5 bg-coral" initial={{ width: 0 }} animate={{ width: "100%" }} transition={{ duration: 3.5, ease: "linear" }} />}
                </button>
              ))}
            </div>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-gradient-to-br from-sky to-coral-wash p-6">
              <AnimatePresence mode="wait">
                <motion.div key={step} initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: -20 }} transition={{ duration: 0.4 }} className="grid h-full place-items-center">
                  {step === 0 && <FormMock />}
                  {step === 1 && <GenMock />}
                  {step === 2 && <EditMock />}
                </motion.div>
              </AnimatePresence>
            </div>
          </Reveal>
        </div>
      </section>

      {/* DESTINATIONS */}
      <section id="places" className="mx-auto max-w-[1440px] px-4 py-20 md:px-6">
        <Reveal className="flex items-end justify-between">
          <div><p className="label text-coral">Destination inspiration</p><h2 className="mt-1 text-3xl font-extrabold tracking-tight">Choose a city in the planner</h2></div>
        </Reveal>
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          {destinations.map((d, i) => (
            <Reveal key={d.name} delay={i * 0.06}>
              <Tilt className="group relative h-72 cursor-pointer overflow-hidden rounded-2xl shadow-md">
                <button onClick={() => router.push(planUrl(d.city))} className="absolute inset-0 text-left">
                  {d.img ? (
                    // eslint-disable-next-line @next/next/no-img-element -- remote decorative photo, no Next image loader in the static build
                    <img src={d.img} alt={d.alt} className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-110" />
                  ) : (
                    <span aria-hidden className="absolute inset-0 grid place-items-center bg-gradient-to-br from-coral-wash via-sky to-mint/30 pb-16">
                      <Icon name={d.icon} className="!text-[56px] text-coral-deep/70" />
                    </span>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate/85 via-slate/10 to-transparent" />
                  <div className="absolute bottom-0 p-4 text-white">
                    <p className="text-lg font-bold">{d.name}</p>
                    <p className="text-xs opacity-80">{d.via ?? d.country}</p>
                    <span className="mt-2 inline-flex translate-y-3 items-center gap-1 rounded-full bg-coral px-3 py-1 text-xs font-bold opacity-0 transition group-hover:translate-y-0 group-hover:opacity-100">Plan this <Icon name="arrow_forward" className="!text-[14px]" /></span>
                  </div>
                </button>
              </Tilt>
            </Reveal>
          ))}
        </div>
      </section>

      {/* SUPPORTED FEATURES */}
      <section id="features" className="bg-slate py-16 text-white">
        <Reveal className="px-4 text-center"><p className="label text-coral">What you can do</p><h2 className="mt-2 text-3xl font-extrabold">Plan, check and revise</h2></Reveal>
        <div className="mx-auto mt-10 grid max-w-[1440px] gap-4 px-4 md:grid-cols-2 md:px-6 lg:grid-cols-3">
          {features.map(([title, detail]) => (
            <article key={title} className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
              <h3 className="font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/85">{detail}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-4 py-20 md:px-6">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-coral to-coral-deep px-6 py-16 text-center text-white">
            <motion.div aria-hidden className="absolute -right-10 -top-10 h-56 w-56 rounded-full bg-white/10" animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 6, repeat: Infinity }} />
            <motion.div aria-hidden className="absolute -bottom-16 -left-10 h-64 w-64 rounded-full bg-white/10" animate={{ scale: [1.1, 1, 1.1] }} transition={{ duration: 7, repeat: Infinity }} />
            <h2 className="relative text-3xl font-extrabold tracking-tight md:text-5xl">Start with your trip details</h2>
            <p className="relative mt-3 text-white/80">Choose a destination, review the available data and build a draft you can edit.</p>
            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.97 }} className="relative mt-8 inline-block">
              <Link href="/trips/new/" className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 font-bold text-coral-deep shadow-xl">Start planning<Icon name="arrow_forward" /></Link>
            </motion.div>
          </div>
        </Reveal>
      </section>
      <Footer />
    </main>
  );
}

/**
 * Static example stops on a real map: drag, +/−, pinch, Ctrl/Cmd + wheel and "Fit all" work; a marker
 * and its list row select each other. The pins keep one identity, so a re-render never resets the view.
 */
function HeroDemo() {
  const stops = days[1].stops;
  const [sel, setSel] = useState(0);
  const pins = useMemo(() => stops.map((s, i) => ({ id: s.id, lat: s.lat, lon: s.lon, label: `${i + 1}. ${s.name}` })), [stops]);
  return (
    <motion.div initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3, duration: 0.7 }} className="relative">
      <div className="card overflow-hidden p-3 shadow-[0_30px_60px_-20px_rgba(15,23,42,0.25)]">
        <div className="flex items-center gap-2 px-1 pb-3">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" /><span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" /><span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
          <span className="ml-2 text-xs font-semibold text-muted">Illustrative preview • Jaipur</span>
        </div>
        <div className="h-64 overflow-hidden rounded-xl md:h-72">
          <TripMap pins={pins} selected={stops[sel].id} cooperativeGestures onSelect={(id) => { const i = stops.findIndex((s) => s.id === id); if (i >= 0) setSel(i); }} />
        </div>
        <p className="mt-3 text-xs text-muted">Example stops and times; your generated draft depends on available data. Lines show visit order, not turn-by-turn directions.</p>
        <div role="group" aria-label="Example stops" className="mt-3 space-y-2">
          {stops.map((s, i) => (
            <motion.button key={s.id} type="button" aria-pressed={i === sel} onClick={() => setSel(i)} animate={{ backgroundColor: i === sel ? "#fff1ec" : "#ffffff" }} className="flex w-full items-center gap-3 rounded-xl p-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral">
              <span className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold text-white ${i === sel ? "bg-coral-deep" : "bg-coral"}`}>{i + 1}</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={placePhoto(s.category === "Lunch" ? "food" : "sight")} alt="" className="h-9 w-9 rounded-lg bg-canvas object-contain p-1" />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{s.name}</p><p className="text-[11px] text-muted">{s.time} • {s.category}</p></div>
              {i === sel && <motion.span layoutId="demo-dot" className="badge-mint">Selected</motion.span>}
            </motion.button>
          ))}
        </div>
      </div>
      <motion.div animate={{ y: [0, -10, 0] }} transition={{ duration: 4, repeat: Infinity }} className="glass pointer-events-none absolute -left-6 top-24 hidden rounded-2xl p-3 shadow-xl md:block">
        <p className="text-[11px] font-bold text-mint">Cost estimates</p><p className="text-sm font-bold">Known prices and unknowns</p>
      </motion.div>
      <motion.div animate={{ y: [0, 10, 0] }} transition={{ duration: 5, repeat: Infinity }} className="glass pointer-events-none absolute -right-4 bottom-28 hidden rounded-2xl p-3 shadow-xl md:block">
        <p className="flex items-center gap-1 text-[11px] font-bold text-coral"><Icon name="fact_check" className="!text-[14px]" />Review your draft</p><p className="text-sm font-bold">Check sources and warnings</p>
      </motion.div>
    </motion.div>
  );
}

function FormMock() {
  return (
    <div className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-5 shadow">
      <p className="font-semibold">Example trip details</p>
      {["Destination: Jaipur", "Dates and travellers", "Interests, pace and budget"].map((label) => (
        <p key={label} className="rounded-xl bg-canvas px-4 py-3 text-sm">{label}</p>
      ))}
      <p className="text-xs text-muted">Confirm your choices in the planner before generating.</p>
    </div>
  );
}

function GenMock() {
  return (
    <div className="w-full max-w-sm space-y-2">
      {["Using available places", "Estimating travel times", "Calculating known costs", "Reporting validation findings"].map((t, i) => (
        <motion.div key={t} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.4 }} className="flex items-center gap-3 rounded-xl bg-white p-3 shadow-sm">
          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: i * 0.4 + 0.3, type: "spring" }} className="ms ms-fill text-mint">check_circle</motion.span>
          <span className="text-sm font-semibold">{t}</span>
        </motion.div>
      ))}
    </div>
  );
}
function EditMock() {
  const items = ["Amber Fort", "Panna Meena ka Kund", "1135 AD lunch"];
  return (
    <div className="w-full max-w-sm space-y-2">
      {items.map((t, i) => (
        <motion.div key={t} animate={i === 1 ? { y: [0, 52, 52, 0], rotate: [0, 2, 2, 0], boxShadow: ["0 1px 2px #0001", "0 20px 30px #0002", "0 20px 30px #0002", "0 1px 2px #0001"] } : i === 2 ? { y: [0, -52, -52, 0] } : {}}
          transition={{ duration: 3, repeat: Infinity, times: [0, 0.3, 0.7, 1] }} className="flex items-center gap-3 rounded-xl bg-white p-3">
          <span className="ms text-muted">keyboard_arrow_up</span><span className="text-sm font-semibold">{t}</span>
        </motion.div>
      ))}
    </div>
  );
}
