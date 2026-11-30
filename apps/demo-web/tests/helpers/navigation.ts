import { vi } from "vitest";

export const navigation = {
  pathname: "/dashboard/",
  query: "",
  params: {} as { tripId?: string },
  router: { push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn() },
};
export function resetNavigation() {
  navigation.pathname = "/dashboard/";
  navigation.query = "";
  navigation.params = {};
  Object.values(navigation.router).forEach((fn) => fn.mockClear());
}
