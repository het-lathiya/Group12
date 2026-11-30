import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { ToastProvider } from "@/components/fx";
import { TripShell } from "@/components/shell";
import { navigation } from "./navigation";

export function renderTrip(page: ReactNode, tab = "itinerary") {
  navigation.params = { tripId: "trip-1" };
  navigation.pathname = `/trips/trip-1/${tab}/`;
  return render(<ToastProvider><TripShell>{page}</TripShell></ToastProvider>);
}
export function renderPage(page: ReactNode) {
  return render(<ToastProvider>{page}</ToastProvider>);
}
