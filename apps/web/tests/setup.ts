import "@testing-library/jest-dom/vitest";

import { act, cleanup } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach } from "vitest";

// sonner's dismiss (0 ms) and unmount (200 ms) timers are never cleared, so a toast left open
// would set state after jsdom is torn down; dismiss it and let those timers run first.
const SONNER_REMOVE_MS = 300;

afterEach(async () => {
  if (document.querySelector("[data-sonner-toast]")) {
    act(() => {
      toast.dismiss();
    });
    await act(
      () => new Promise((resolve) => setTimeout(resolve, SONNER_REMOVE_MS)),
    );
  }
  cleanup();
});
