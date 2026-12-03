import type { Metadata } from "next";
import { ContactLink, LegalPage } from "@/components/legal";

export const metadata: Metadata = { title: "Privacy — TripBook", description: "What TripBook stores and which outside services it uses." };

export default function Privacy() {
  return (
    <LegalPage title="Privacy" updated="3 December 2026">
      <p>TripBook is a course project of Group 12 for IT314 (Software Engineering), Autumn 2026-27. This page explains, in plain language, what the app stores and which outside services it uses.</p>
      <section>
        <h2>What we store</h2>
        <ul>
          <li>Your account: your email address and sign-in details, handled by Supabase Auth. If you sign in with Google, Supabase receives your email address and name from Google.</li>
          <li>Your profile: display name, home country and preferred currency, if you enter them.</li>
          <li>Your trips: destinations, dates, travellers, preferences and notes, the itineraries made for them and the versions you save. These are kept in the project database.</li>
        </ul>
        <p className="mt-2">Please do not put sensitive personal details in free-text trip notes.</p>
      </section>
      <section>
        <h2>Outside services we use</h2>
        <ul>
          <li>Supabase Auth, for sign-in, including Google sign-in.</li>
          <li>Google Gemini, with Groq as a backup, to write the plan text from your trip details and the places we send it.</li>
          <li>OpenStreetMap data, through Nominatim (city search) and Overpass (places), and OpenFreeMap map tiles.</li>
          <li>Wikivoyage, Wikipedia and Wikimedia Commons, for destination guides and place photos.</li>
          <li>OpenRouteService, for travel times between stops.</li>
          <li>Geoapify, to match places to their Wikidata and Wikipedia entries so their photos can be shown. It receives place names and coordinates, never your details.</li>
          <li>Yaanmitra, when you compare fares on the costs page. It receives the city you start from, the destination, the date and the number of travellers, never your details. Our server sends the request, not your browser.</li>
        </ul>
      </section>
      <section>
        <h2>What we do not do</h2>
        <ul>
          <li>No payments, no bookings and no live prices: TripBook only plans trips.</li>
          <li>We do not sell your data or share it beyond the services listed above.</li>
        </ul>
      </section>
      <section>
        <h2>Deleting your account</h2>
        <p>To have your account and trips deleted, write to us at <ContactLink />.</p>
      </section>
      <section>
        <h2>About this service</h2>
        <p>TripBook is run for the course evaluation and may be taken offline after it. Questions about this page: <ContactLink />.</p>
      </section>
    </LegalPage>
  );
}
