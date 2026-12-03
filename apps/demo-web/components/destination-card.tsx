"use client";

import { useState } from "react";
import { Tilt } from "@/components/fx";
import { Icon } from "@/components/ui";
import type { LandingDestination } from "@/lib/data";

/**
 * A landing inspiration card. Shows the destination's photo, or its icon when there is no photo
 * or the photo fails to load. A credited photo shows "Photo: {author}, {licence} · Wikimedia Commons"
 * at the top, linked to the Commons file page and kept outside the button (no link inside a button).
 */
export function DestinationCard({ d, onPlan }: { d: LandingDestination; onPlan: () => void }) {
  const [failed, setFailed] = useState(false);
  const photo = d.img && !failed ? d.img : null;
  return (
    <Tilt className="group relative h-72 cursor-pointer overflow-hidden rounded-2xl shadow-md">
      <button onClick={onPlan} className="absolute inset-0 text-left">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- remote decorative photo, no Next image loader in the static build
          <img src={photo} alt={d.alt} onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-110" />
        ) : (
          <span aria-hidden data-testid="destination-icon" className="absolute inset-0 grid place-items-center bg-gradient-to-br from-coral-wash via-sky to-mint/30 pb-16">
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
      {photo && d.credit && (
        <a
          href={d.credit.page}
          target="_blank"
          rel="noopener noreferrer"
          className="absolute inset-x-0 top-0 z-10 bg-slate/80 px-2 py-1 text-[10px] leading-snug text-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white"
        >
          Photo: {d.credit.author}, {d.credit.licence} · Wikimedia Commons<span className="sr-only"> file page (opens in a new tab)</span>
        </a>
      )}
    </Tilt>
  );
}
