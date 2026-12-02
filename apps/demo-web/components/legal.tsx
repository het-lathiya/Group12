import Link from "next/link";
import { Footer, Logo } from "@/components/ui";

/** The project's public contact (privacy questions, account deletion, support). */
export const CONTACT_URL = "https://github.com/het-lathiya/Group12/issues";

export function ContactLink() {
  return <a href={CONTACT_URL} className="font-semibold text-coral-deep underline" rel="noopener noreferrer">github.com/het-lathiya/Group12/issues</a>;
}

/** Static information pages (Privacy, Terms, Support): readable without signing in. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-hair bg-canvas/80">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 md:px-6">
          <Logo />
          <nav aria-label="Account" className="flex items-center gap-2">
            <Link href="/sign-in/" className="rounded-xl px-4 py-2 text-sm font-semibold hover:bg-white">Sign in</Link>
            <Link href="/sign-up/" className="btn-dark">Get started</Link>
          </nav>
        </div>
      </header>
      <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 md:px-6">
        <p className="label text-coral-deep">TripBook</p>
        <h1 className="mt-1 text-[32px] font-extrabold leading-10 tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-muted">Last updated {updated}</p>
        <div className="mt-8 space-y-6 text-[15px] leading-relaxed text-body [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-slate [&_li]:ml-5 [&_li]:list-disc [&_ul]:mt-2 [&_ul]:space-y-1">{children}</div>
      </main>
      <Footer />
    </div>
  );
}
