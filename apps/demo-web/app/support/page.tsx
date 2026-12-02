import type { Metadata } from "next";
import Link from "next/link";
import { ContactLink, LegalPage } from "@/components/legal";

export const metadata: Metadata = { title: "Support — TripBook", description: "How to get help with TripBook." };

export default function Support() {
  return (
    <LegalPage title="Support" updated="3 December 2026">
      <p>TripBook is a course project of Group 12 for IT314 (Software Engineering), Autumn 2026-27.</p>
      <section>
        <h2>Getting help</h2>
        <ul>
          <li>If a plan looks wrong, open the trip&apos;s Day-by-Day tab and read the plan checks: they explain missing hours, unknown prices and timing problems.</li>
          <li>To report a problem or ask a question, open an issue at <ContactLink />.</li>
          <li>To have your account and trips deleted, write to the same address.</li>
        </ul>
      </section>
      <section>
        <h2>More information</h2>
        <p>See <Link href="/privacy/" className="font-semibold text-coral-deep underline">Privacy</Link> and <Link href="/terms/" className="font-semibold text-coral-deep underline">Terms</Link>.</p>
      </section>
    </LegalPage>
  );
}
