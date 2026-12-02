import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const auth = {
  getSession: vi.fn(),
  refreshSession: vi.fn(),
  signOut: vi.fn(),
};
vi.mock("@/lib/auth/supabase", () => ({ getSupabase: () => ({ auth }) }));

import {
  ApiError,
  api,
  apiOrigin,
  authFetch,
  unwrap,
  type ErrorCode,
} from "@/lib/api/client";
import { describeError, ERROR_CATALOGUE } from "@/lib/api/errors";

const session = (token: string | null) => ({
  data: { session: token ? { access_token: token } : null },
});

function envelope(status: number) {
  return new Response(
    JSON.stringify({
      error: {
        code: "UNAUTHENTICATED",
        message: "Please sign in again.",
        request_id: "req-1",
        details: [],
        retry_after_s: null,
      },
    }),
    { status },
  );
}

describe("apiOrigin", () => {
  it("drops the /api/v1 suffix that the contract paths already carry", () => {
    expect(apiOrigin("http://localhost:8000/api/v1")).toBe(
      "http://localhost:8000",
    );
    expect(apiOrigin("https://api.example.test/api/v1/")).toBe(
      "https://api.example.test",
    );
  });
});

describe("ApiError.from", () => {
  it("parses the error envelope", () => {
    const body = {
      error: {
        code: "STALE_PLAN",
        message: "Reload.",
        request_id: "r",
        details: [{ field: "plan_revision", message: "old" }],
        retry_after_s: null,
      },
    };
    const error = ApiError.from(new Response(null, { status: 409 }), body);
    expect(error).toMatchObject({
      status: 409,
      code: "STALE_PLAN",
      message: "Reload.",
      requestId: "r",
      details: [{ field: "plan_revision", message: "old" }],
    });
  });

  it("falls back to a generic message for a body that is not an envelope", () => {
    const error = ApiError.from(new Response(null, { status: 502 }), "<html>");
    expect(error.code).toBe("INTERNAL");
    expect(error.status).toBe(502);
  });
});

describe("authFetch", () => {
  const fetchMock = vi.fn<(request: Request) => Promise<Response>>();
  const assign = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("location", {
      pathname: "/trips/1",
      search: "?tab=costs",
      assign,
    });
    auth.getSession.mockResolvedValue(session("old"));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it("sends the bearer token and a request ID", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
    await authFetch(new Request("http://api.test/api/v1/me"));
    const sent = fetchMock.mock.calls[0][0];
    expect(sent.headers.get("Authorization")).toBe("Bearer old");
    expect(sent.headers.get("X-Request-ID")).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("refreshes once on 401 and repeats the request with the new token", async () => {
    fetchMock
      .mockResolvedValueOnce(envelope(401))
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));
    auth.refreshSession.mockResolvedValue(session("new"));
    const response = await authFetch(
      new Request("http://api.test/api/v1/trips", {
        method: "POST",
        body: '{"a":1}',
      }),
    );
    expect(response.status).toBe(200);
    const retried = fetchMock.mock.calls[1][0];
    expect(retried.headers.get("Authorization")).toBe("Bearer new");
    expect(await retried.text()).toBe('{"a":1}');
    expect(assign).not.toHaveBeenCalled();
  });

  it("signs out and redirects to sign-in after a second 401", async () => {
    fetchMock.mockImplementation(async () => envelope(401));
    auth.refreshSession.mockResolvedValue(session("new"));
    const response = await authFetch(new Request("http://api.test/api/v1/me"));
    expect(response.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(assign).toHaveBeenCalledWith(
      "/sign-in?next=%2Ftrips%2F1%3Ftab%3Dcosts",
    );
  });

  it("sends without Authorization when no session exists and preserves existing X-Request-ID", async () => {
    auth.getSession.mockResolvedValueOnce(session(null));
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 200 }));
    const req = new Request("http://api.test/api/v1/me", {
      headers: { "X-Request-ID": "custom-id" },
    });
    await authFetch(req);
    const sent = fetchMock.mock.calls[0][0];
    expect(sent.headers.get("Authorization")).toBeNull();
    expect(sent.headers.get("X-Request-ID")).toBe("custom-id");
  });

  it("signs out immediately on 401 when refreshSession returns no token", async () => {
    fetchMock.mockResolvedValueOnce(envelope(401));
    auth.refreshSession.mockResolvedValueOnce(session(null));
    const response = await authFetch(new Request("http://api.test/api/v1/me"));
    expect(response.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(assign).toHaveBeenCalledWith(
      "/sign-in?next=%2Ftrips%2F1%3Ftab%3Dcosts",
    );
  });
});

describe("apiOrigin, ApiError.from, api, unwrap, describeError", () => {
  it("throws from apiOrigin when NEXT_PUBLIC_API_BASE_URL is missing", () => {
    expect(() => apiOrigin("")).toThrow(/NEXT_PUBLIC_API_BASE_URL must be set/);
  });

  it("handles ApiError.from defaults for missing details/retry_after_s and 4xx non-envelope", () => {
    const withDefaults = ApiError.from(new Response(null, { status: 400 }), {
      error: {
        code: "VALIDATION_ERROR",
        message: "Bad input",
        request_id: null,
      },
    });
    expect(withDefaults.details).toEqual([]);
    expect(withDefaults.retryAfterS).toBeNull();

    const nonEnvelope4xx = ApiError.from(
      new Response(null, {
        status: 400,
        headers: { "X-Request-ID": "req-400" },
      }),
      "bad",
    );
    expect(nonEnvelope4xx.code).toBe("VALIDATION_ERROR");
    expect(nonEnvelope4xx.requestId).toBe("req-400");
  });

  it("creates and reuses the singleton api client and unwraps responses", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://api.test/api/v1");
    const first = api();
    const second = api();
    expect(first).toBe(second);

    expect(
      unwrap({
        data: { ok: true },
        response: new Response(null, { status: 200 }),
      }),
    ).toEqual({ ok: true });
    expect(() =>
      unwrap({
        error: {
          error: {
            code: "NOT_FOUND",
            message: "Missing",
            request_id: "r-nf",
            details: [],
            retry_after_s: null,
          },
        },
        response: new Response(null, { status: 404 }),
      }),
    ).toThrow(ApiError);
    vi.unstubAllEnvs();
  });

  it("falls back to INTERNAL in describeError when an ApiError code is unknown", () => {
    const unknown = new ApiError(
      500,
      "UNKNOWN_CODE" as ErrorCode,
      "line1\nline2",
      [],
      null,
      null,
    );
    expect(describeError(unknown)).toEqual({
      ...ERROR_CATALOGUE.INTERNAL,
      code: "INTERNAL",
      message: null,
      requestId: null,
      retryAfterS: null,
    });
  });
});
