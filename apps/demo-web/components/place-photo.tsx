"use client";

import { placePhoto, type Category, type PlaceImage } from "@/lib/api";

// IMD-230: only Wikimedia Commons thumbnails are shown; anything else falls back to the icon.
export function usableImage(image: PlaceImage | null | undefined): PlaceImage | null {
  if (!image) return null;
  return image.url.startsWith("https://upload.wikimedia.org/") && image.source_url.startsWith("https://commons.wikimedia.org/") ? image : null;
}

/** "Photo: {credit}, {license} · Wikimedia Commons", the licence and Commons page as links. */
export function PhotoCredit({ image, className = "" }: { image: PlaceImage; className?: string }) {
  const stop = (e: React.MouseEvent) => e.stopPropagation();
  const link = "underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-deep";
  return (
    <p className={`text-[10px] leading-snug ${className}`}>
      Photo: {image.credit},{" "}
      {image.license_url ? (
        <a href={image.license_url} target="_blank" rel="noopener noreferrer" onClick={stop} className={link}>
          {image.license}
          <span className="sr-only"> licence (opens in a new tab)</span>
        </a>
      ) : (
        image.license
      )}{" "}
      ·{" "}
      <a href={image.source_url} target="_blank" rel="noopener noreferrer" onClick={stop} className={link}>
        Wikimedia Commons<span className="sr-only"> file page (opens in a new tab)</span>
      </a>
    </p>
  );
}

/**
 * A place's Commons photo filling its (relative) parent, with the credit shown on hover or focus
 * and as a tooltip; without a photo, the category illustration as before.
 */
export function PlacePhoto({ place, className }: { place: { name: string; category: Category; image?: PlaceImage | null }; className: string }) {
  const image = usableImage(place.image);
  if (!image) {
    // eslint-disable-next-line @next/next/no-img-element -- local decorative SVG, static export
    return <img src={placePhoto(place.category)} alt="" className={className} />;
  }
  const tooltip = `Photo: ${image.credit}, ${image.license} · Wikimedia Commons`;
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- images are unoptimised (static export) */}
      <img src={image.url} alt={place.name} title={tooltip} width={640} height={427} loading="lazy" className={className} />
      <PhotoCredit image={image} className="absolute inset-x-0 bottom-0 bg-slate/80 px-2 py-1 text-white opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100" />
    </>
  );
}

/** A small photo with its credit beside it, for list rows (trip summary); nothing without one. */
export function PhotoRow({ place, className = "" }: { place: { name: string; image?: PlaceImage | null }; className?: string }) {
  const image = usableImage(place.image);
  if (!image) return null;
  return (
    <span className={`flex items-center gap-2 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- images are unoptimised (static export) */}
      <img src={image.url} alt={place.name} width={48} height={32} loading="lazy" className="h-8 w-12 shrink-0 rounded object-cover" />
      <PhotoCredit image={image} className="text-slate-600" />
    </span>
  );
}
