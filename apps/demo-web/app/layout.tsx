import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/fx";

const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"], style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: { default: "TripBook — AI travel planner", template: "%s | TripBook" },
  description: "Plan multi-day trips with AI: itinerary, map, costs and versions in one place.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={figtree.variable}>
      <head>
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0..1,0&display=swap" />
      </head>
      <body className="antialiased"><ToastProvider>{children}</ToastProvider></body>
    </html>
  );
}
