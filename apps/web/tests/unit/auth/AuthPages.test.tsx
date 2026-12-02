import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/auth/SignInForm", () => ({
  SignInForm: ({
    next,
    confirmationFailed,
  }: {
    next: string;
    confirmationFailed: boolean;
  }) => (
    <div
      data-testid="sign-in-form"
      data-next={next}
      data-failed={String(confirmationFailed)}
    />
  ),
}));

vi.mock("@/components/auth/SignUpForm", () => ({
  SignUpForm: ({ next }: { next: string }) => (
    <div data-testid="sign-up-form" data-next={next} />
  ),
}));

vi.mock("@/components/shell/AppShell", () => ({
  AppShell: ({
    children,
    variant,
  }: {
    children: React.ReactNode;
    variant?: string;
  }) => (
    <div data-testid="shell" data-variant={variant}>
      {children}
    </div>
  ),
}));

import SignInPage, {
  metadata as signInMeta,
} from "@/app/(public)/sign-in/page";
import SignUpPage, {
  metadata as signUpMeta,
} from "@/app/(public)/sign-up/page";

describe("Auth public pages", () => {
  it("renders SignInPage and resolves async SignInWithParams for string and array params", async () => {
    expect(signInMeta.title).toContain("Sign in");
    const page1 = SignInPage({
      params: Promise.resolve({}),
      searchParams: Promise.resolve({
        next: "/trips/1",
        error: "confirmation",
      }),
    });
    const shell = render(page1);
    expect(screen.getByTestId("shell")).toHaveAttribute(
      "data-variant",
      "public",
    );
    const suspense1 = page1.props.children as ReactElement<{
      children: ReactElement<{
        searchParams: Promise<Record<string, string | string[] | undefined>>;
      }>;
    }>;
    const asyncChild1 = suspense1.props.children;
    const AsyncFn1 = asyncChild1.type as (
      props: typeof asyncChild1.props,
    ) => Promise<ReactElement>;
    const resolved1 = render(await AsyncFn1(asyncChild1.props));
    const form1 = resolved1.getByTestId("sign-in-form");
    expect(form1).toHaveAttribute("data-next", "/trips/1");
    expect(form1).toHaveAttribute("data-failed", "true");
    resolved1.unmount();
    shell.unmount();

    const page2 = SignInPage({
      params: Promise.resolve({}),
      searchParams: Promise.resolve({
        next: ["/profile", "/ignored"],
        error: ["other"],
      }),
    });
    const suspense2 = page2.props.children as ReactElement<{
      children: ReactElement<{
        searchParams: Promise<Record<string, string | string[] | undefined>>;
      }>;
    }>;
    const asyncChild2 = suspense2.props.children;
    const AsyncFn2 = asyncChild2.type as (
      props: typeof asyncChild2.props,
    ) => Promise<ReactElement>;
    const resolved2 = render(await AsyncFn2(asyncChild2.props));
    const form2 = resolved2.getByTestId("sign-in-form");
    expect(form2).toHaveAttribute("data-next", "/profile");
    expect(form2).toHaveAttribute("data-failed", "false");
  });

  it("renders SignUpPage and resolves async SignUpWithParams for string and array params", async () => {
    expect(signUpMeta.title).toContain("Create an account");
    const page1 = SignUpPage({
      params: Promise.resolve({}),
      searchParams: Promise.resolve({ next: "/trips/2" }),
    });
    const shell = render(page1);
    expect(screen.getByTestId("shell")).toHaveAttribute(
      "data-variant",
      "public",
    );
    const suspense1 = page1.props.children as ReactElement<{
      children: ReactElement<{
        searchParams: Promise<Record<string, string | string[] | undefined>>;
      }>;
    }>;
    const asyncChild1 = suspense1.props.children;
    const AsyncFn1 = asyncChild1.type as (
      props: typeof asyncChild1.props,
    ) => Promise<ReactElement>;
    const resolved1 = render(await AsyncFn1(asyncChild1.props));
    expect(resolved1.getByTestId("sign-up-form")).toHaveAttribute(
      "data-next",
      "/trips/2",
    );
    resolved1.unmount();
    shell.unmount();

    const page2 = SignUpPage({
      params: Promise.resolve({}),
      searchParams: Promise.resolve({ next: ["/dashboard", "/x"] }),
    });
    const suspense2 = page2.props.children as ReactElement<{
      children: ReactElement<{
        searchParams: Promise<Record<string, string | string[] | undefined>>;
      }>;
    }>;
    const asyncChild2 = suspense2.props.children;
    const AsyncFn2 = asyncChild2.type as (
      props: typeof asyncChild2.props,
    ) => Promise<ReactElement>;
    const resolved2 = render(await AsyncFn2(asyncChild2.props));
    expect(resolved2.getByTestId("sign-up-form")).toHaveAttribute(
      "data-next",
      "/dashboard",
    );
  });
});
