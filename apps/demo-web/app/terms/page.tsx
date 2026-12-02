import type { Metadata } from "next";
import Link from "next/link";
import { ContactLink, LegalPage } from "@/components/legal";

export const metadata: Metadata = { title: "Terms — TripBook", description: "The terms for using the TripBook course project." };

export default function Terms() {
  return (
    <LegalPage title="Terms" updated="3 December 2026">
      <p>TripBook is a course project of Group 12 for IT314 (Software Engineering), Autumn 2026-27. By using it you agree to these terms.</p>
      <section>
        <h2>What TripBook is</h2>
        <p>TripBook helps you draft and edit day-by-day trip plans. Plans are written with AI from place data. Opening hours, travel times and prices are estimates or may be unknown, so check them with the place before you travel.</p>
      </section>
      <section>
        <h2>What TripBook is not</h2>
        <ul>
          <li>It takes no payments, makes no bookings and shows no live prices.</li>
          <li>It is a student project, not a commercial service, and may be taken offline after the course evaluation.</li>
        </ul>
      </section>
      <section>
        <h2>Your data</h2>
        <p>What we store and which services we use is described on the <Link href="/privacy/" className="font-semibold text-coral-deep underline">Privacy</Link> page.</p>
      </section>
      <section>
        <h2>Contact</h2>
        <p>Questions, problems or a request to delete your account: <ContactLink />.</p>
      </section>
    </LegalPage>
  );
}
