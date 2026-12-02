"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TripMap } from "@/components/map";
import { Footer, Icon, Logo } from "@/components/ui";
import { days, destinations } from "@/lib/data";

const wide = (src: string) => src.replace("w=800", "w=2000");
const prompts = ["Jaipur with family", "A Mumbai weekend on a budget", "Udaipur lakes and sights", "Kochi food and museums"];
const steps = [
  { title: "Choose your trip details", text: "Select a destination, dates, travellers, interests and budget in the trip form.", panel: "bg-cobalt", heading: "text-[#f7c9d4]", items: [["location_on", "Jaipur, 3 days"], ["group", "2 adults, 1 child"], ["payments", "Budget ₹30,000"]] },
  { title: "Generate a draft", text: "Create a day-by-day itinerary from available places, with estimated travel times, costs and validation findings.", panel: "bg-rust", heading: "text-[#ffd9b8]", items: [["place", "Uses available places"], ["route", "Estimates travel times"], ["fact_check", "Reports what to check"]] },
  { title: "Review and edit", text: "Move, retime, remove or lock stops. Review costs and save or restore itinerary versions.", panel: "bg-olive", heading: "text-lime", items: [["lock", "Amber Fort, locked"], ["swap_vert", "Panna Meena ka Kund, moved"], ["history", "Version saved"]] },
];
const features = [
  ["Must-visit places", "Choose up to 10 places before generating. If one can't fit, the plan says so."],
  ["Step-free access", "Ask for step-free places when you set your preferences."],
  ["Review costs", "See planning estimates and unknown prices; check details before travelling."],
  ["Keep versions", "Save a version of your itinerary and restore it when you need to."],
  ["Search for a city", "When any-city mode is enabled, search and import a city. Available place data determines whether planning can continue."],
  ["Read the sources", "Inspect place attribution and available guide citations alongside your itinerary."],
];

export default function Home() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const go = (t: string) => router.push(t.trim() ? `/trips/new/?q=${encodeURIComponent(t.trim())}` : "/trips/new/");

  return (
    <>
      <main>
      <div className="relative isolate m-2 flex min-h-[calc(100svh-1rem)] flex-col overflow-hidden rounded-3xl bg-ink text-white sm:m-3 sm:min-h-[calc(100svh-1.5rem)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={wide(destinations[2].img)} alt="" fetchPriority="high" className="absolute inset-0 -z-20 h-full w-full object-cover" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-ink via-ink/70 to-ink/50" />
        <header className="flex items-center justify-between gap-3 px-4 py-4 sm:px-8">
          <Logo />
          <nav aria-label="Page sections" className="hidden gap-7 text-sm font-semibold md:flex">
            <a href="#how" className="hover:underline">How it works</a>
            <a href="#places" className="hover:underline">Destinations</a>
            <a href="#features" className="hover:underline">Features</a>
          </nav>
          <div className="flex items-center gap-1">
            <Link href="/sign-in/" className="flex min-h-[44px] items-center rounded-full px-3 text-sm font-semibold hover:bg-white/15 sm:px-4">Sign in</Link>
            <Link href="/sign-up/" className="hidden min-h-[44px] items-center rounded-full bg-white px-5 text-sm font-semibold text-ink hover:bg-sage sm:flex">Get started</Link>
          </div>
        </header>

        <section className="mt-auto px-4 pb-8 pt-16 sm:px-8 sm:pb-12">
          <h1 className="max-w-5xl text-[clamp(2.75rem,8vw,6rem)] font-extrabold leading-[0.98] tracking-[-0.035em]">Plan your trip, <em className="font-medium text-lime">step by step.</em></h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">Tell us where, when and how you like to travel. Get a day-by-day draft with travel times and costs, then make it your own.</p>
          <form onSubmit={(e) => { e.preventDefault(); go(q); }} className="mt-7 flex max-w-2xl items-center gap-2 rounded-full bg-white p-2 pl-5 text-ink focus-within:ring-4 focus-within:ring-lime">
            <Icon name="travel_explore" className="text-moss" />
            <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Describe your trip" placeholder="5 days in Manali, love hikes and cafés" className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none" />
            <button type="submit" aria-label="Plan trip" className="btn-primary shrink-0 !px-3.5 sm:!px-5"><span className="hidden sm:inline">Plan trip</span><Icon name="arrow_forward" /></button>
          </form>
          <div className="mt-4 flex flex-wrap gap-2">
            {prompts.map((p) => <button key={p} type="button" onClick={() => go(p)} className="min-h-[44px] rounded-full border border-white/60 bg-ink/60 px-4 text-sm font-semibold hover:bg-white hover:text-ink">{p}</button>)}
          </div>
          <p className="mt-5 max-w-xl text-sm text-white/90">Your note can prefill the planner. Confirm the destination, dates and budget in the form; this is not a chat or booking service.</p>
        </section>
      </div>

        <section id="how" aria-label="How it works" className="space-y-2 px-2 sm:space-y-3 sm:px-3">
          {steps.map((s) => (
            <article key={s.title} className={`grid items-center gap-10 rounded-3xl px-6 py-14 text-white sm:px-12 lg:min-h-[30rem] lg:grid-cols-2 lg:px-20 ${s.panel}`}>
              <div>
                <h2 className={`max-w-lg text-[clamp(2.25rem,5vw,4.25rem)] font-extrabold leading-none tracking-[-0.03em] ${s.heading}`}>{s.title}</h2>
                <p className="mt-6 max-w-md text-base leading-relaxed sm:text-lg">{s.text}</p>
              </div>
              <div className="w-full max-w-md lg:justify-self-end">
                <ul className="space-y-3">
                  {s.items.map(([icon, text], i) => (
                    <li key={text} className={`flex items-center gap-3 rounded-2xl bg-white p-4 font-semibold text-ink ${i === 1 ? "sm:translate-x-8" : ""}`}><Icon name={icon} className="!text-[22px] text-moss" />{text}</li>
                  ))}
                </ul>
                <p className="mt-4 text-sm">Example only</p>
              </div>
            </article>
          ))}
        </section>

        <section aria-labelledby="preview-heading" className="mx-auto grid max-w-[1440px] items-center gap-10 px-4 py-20 sm:px-8 lg:grid-cols-[5fr_7fr] lg:py-28">
          <div>
            <h2 id="preview-heading" className="text-4xl font-extrabold leading-tight tracking-tight md:text-5xl">See the whole day <em className="font-medium text-moss">on one map.</em></h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-body">Each stop has a time and a place on the map, so you can see how your day fits together.</p>
          </div>
          <DayPreview />
        </section>

        <section id="places" aria-labelledby="places-heading" className="mx-auto max-w-[1440px] px-4 pb-20 sm:px-8 lg:pb-28">
          <h2 id="places-heading" className="max-w-2xl text-4xl font-extrabold leading-tight tracking-tight md:text-5xl">Where to <em className="font-medium text-moss">next?</em></h2>
          <p className="mt-4 max-w-xl text-body">Pick one for ideas. The planner shows which cities are available.</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {destinations.map((d) => (
              <button key={d.name} type="button" onClick={() => go(`4 days in ${d.name}`)} className="group relative h-80 overflow-hidden rounded-3xl text-left">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={d.img} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                <span className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-3 rounded-2xl bg-white p-4">
                  <span><b className="block text-lg leading-tight">{d.name}</b><span className="text-sm text-muted">{d.country}</span></span>
                  <span className="flex min-h-[44px] items-center gap-1 rounded-full bg-lime px-4 text-sm font-semibold">Plan<Icon name="arrow_forward" className="!text-[16px]" /></span>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section id="features" aria-labelledby="features-heading" className="mx-2 rounded-3xl bg-sage px-6 py-16 sm:mx-3 sm:px-12 lg:px-20 lg:py-24">
          <h2 id="features-heading" className="max-w-2xl text-4xl font-extrabold leading-tight tracking-tight md:text-5xl">Plan it around how you travel</h2>
          <div className="mt-10 grid gap-x-16 md:grid-cols-2">
            {features.map(([title, detail]) => (
              <div key={title} className="border-t border-ink/25 py-6">
                <h3 className="text-xl font-bold">{title}</h3>
                <p className="mt-2 max-w-md leading-relaxed">{detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="relative isolate m-2 grid min-h-[30rem] place-items-center overflow-hidden rounded-3xl bg-ink px-6 py-20 text-center text-white sm:m-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={wide(destinations[1].img)} alt="" loading="lazy" className="absolute inset-0 -z-20 h-full w-full object-cover" />
          <div aria-hidden className="absolute inset-0 -z-10 bg-ink/75" />
          <div>
            <h2 className="text-4xl font-extrabold leading-tight tracking-tight md:text-6xl">Your next trip starts here.</h2>
            <p className="mx-auto mt-4 max-w-lg text-lg">Choose a destination, review the available data and build a draft you can edit.</p>
            <Link href="/trips/new/" className="btn-primary mt-8 !px-7">Start planning<Icon name="arrow_forward" /></Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

function DayPreview() {
  const stops = days[1].stops;
  const [sel, setSel] = useState(0);
  return (
    <div className="card overflow-hidden p-3">
      <p className="px-2 pb-3 pt-1 text-sm font-semibold text-muted">Illustrative preview • Jaipur</p>
      <div className="h-72 overflow-hidden rounded-2xl">
        <TripMap pins={stops.map((s) => ({ id: s.id, lat: s.lat, lon: s.lon }))} selected={stops[sel].id} onSelect={(id) => setSel(stops.findIndex((s) => s.id === id))} />
      </div>
      <div className="mt-3 grid gap-1 sm:grid-cols-2">
        {stops.map((s, i) => (
          <button key={s.id} type="button" aria-pressed={i === sel} onClick={() => setSel(i)} className={`flex min-h-[56px] items-center gap-3 rounded-2xl p-3 text-left ${i === sel ? "bg-ink text-white" : "hover:bg-sky"}`}>
            <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${i === sel ? "bg-lime text-ink" : "bg-sage"}`}>{i + 1}</span>
            <span className="min-w-0"><b className="block truncate text-sm">{s.name}</b><span className={`text-xs tabular-nums ${i === sel ? "text-white/90" : "text-muted"}`}>{s.time}</span></span>
          </button>
        ))}
      </div>
      <p className="p-2 text-xs text-muted">Example stops and times; your generated draft depends on available data. Lines show visit order, not turn-by-turn directions.</p>
    </div>
  );
}
