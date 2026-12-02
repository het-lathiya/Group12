import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, vi } from "vitest";
import { resetAuth } from "./helpers/auth";
import { resetNavigation } from "./helpers/navigation";

vi.mock("@supabase/supabase-js", async () => ({ createClient: (await import("./helpers/auth")).createClient }));
vi.mock("next/navigation", async () => {
  const { navigation } = await import("./helpers/navigation");
  return { useRouter: () => navigation.router, usePathname: () => navigation.pathname, useParams: () => navigation.params, useSearchParams: () => new URLSearchParams(navigation.query) };
});
vi.mock("motion/react", async () => {
  const { createElement, forwardRef } = await import("react");
  const ignored = new Set(["initial", "animate", "exit", "transition", "variants", "whileInView", "viewport", "whileHover", "whileTap", "layout", "layoutId", "custom", "onAnimationComplete", "axis", "values", "value", "onReorder", "dragControls", "dragListener", "onDragStart", "onDragEnd", "whileDrag"]);
  const cache = new Map();
  const motion = new Proxy({}, { get(_target, tag: string) {
    if (!cache.has(tag)) {
      const component = forwardRef<HTMLElement, { children?: ReactNode; [name: string]: unknown }>(({ children, ...props }, ref) => {
        const plain = Object.fromEntries(Object.entries(props).filter(([name]) => !ignored.has(name)));
        return createElement(tag, { ...plain, ref }, children as ReactNode);
      });
      component.displayName = `Motion(${tag})`;
      cache.set(tag, component);
    }
    return cache.get(tag);
  } });
  return { motion, Reorder: { Group: Reflect.get(motion, "ol"), Item: Reflect.get(motion, "li") }, useDragControls: () => ({ start: vi.fn() }), AnimatePresence: ({ children }: { children: ReactNode }) => children, MotionConfig: ({ children }: { children: ReactNode }) => children, useInView: () => false,
    useMotionValue: (value: number) => ({ get: () => value, set: vi.fn() }), useSpring: (value: unknown) => value, useTransform: () => 0 };
});

beforeEach(() => {
  resetAuth();
  resetNavigation();
  window.history.replaceState({}, "", "/");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://auth.example.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "public-unit-placeholder");
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "/api/v1");
  vi.stubEnv("NEXT_PUBLIC_FEATURES_DISABLED", "");
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("Unexpected network request in a unit test"); }));
  Object.defineProperty(window, "matchMedia", { configurable: true, value: vi.fn((query: string) => ({ matches: false, media: query, onchange: null, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn() })) });
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.scrollBy = vi.fn();
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
