import { afterEach, expect, it, vi } from "vitest";
import { homeRecommendationPageSchema, homeScreenApi } from "./home-screen";

afterEach(() => vi.unstubAllGlobals());

it("keeps valid home sections and reports only type and reason for omitted sections", async () => {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json({
    layout_revision_id: 12,
    sections: [
      { id: "events", type: "events", events: [], unavailable: false },
      { type: "future-block", private_payload: "ignored" },
      { type: "categories", chips: "invalid" },
    ],
  })).mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetch);

  const home = await homeScreenApi.homeScreen("test-request", "member-token");
  expect(home.sections.map((section) => section.type)).toEqual(["events"]);
  expect(fetch.mock.calls[1]?.[0]).toMatch(/\/home\/screen\/observations$/);
  expect(new Headers(fetch.mock.calls[1]?.[1].headers).get("Authorization")).toBeNull();
  expect(JSON.parse(fetch.mock.calls[1]?.[1].body)).toEqual({
    layout_revision_id: 12,
    sections: [
      { type: "future-block", reason: "unknown_type" },
      { type: "categories", reason: "invalid_payload" },
    ],
  });
});

it("accepts old recommendation responses and ignores invalid optional observations", () => {
  expect(homeRecommendationPageSchema.parse({ products: [] })).toEqual({ products: [] });
  expect(homeRecommendationPageSchema.parse({
    products: [], next_offset: 25, observation: { token: "decision", items: [{ product_id: 7, position: -1 }] },
  })).toMatchObject({ products: [], next_offset: 25, observation: undefined });
});

it("sends server positions and credentials without changing auth on a rejected observation", async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  vi.stubGlobal("fetch", fetch);
  const unauthorized = vi.fn();
  window.addEventListener("commerce:unauthorized", unauthorized);
  const payload = { token: "decision", items: [{ product_id: 7, position: 26, display_position: 12 }] };
  const signal = new AbortController().signal;
  try {
    await expect(homeScreenApi.recordRecommendationObservation(payload, "member-token", signal)).resolves.toBe("accepted");
    await expect(homeScreenApi.recordRecommendationObservation(payload, "member-token", signal)).resolves.toBe("unauthorized");
    await expect(homeScreenApi.recordRecommendationObservation(payload, null, signal)).resolves.toBe("retryable");
    expect(unauthorized).not.toHaveBeenCalled();
    expect(fetch.mock.calls[0]?.[0]).toMatch(/\/home\/screen\/recommendation-observations$/);
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({ method: "POST", credentials: "include", signal });
    expect(new Headers(fetch.mock.calls[0]?.[1].headers).get("Authorization")).toBe("Bearer member-token");
    expect(new Headers(fetch.mock.calls[2]?.[1].headers).get("Authorization")).toBeNull();
    expect(JSON.parse(fetch.mock.calls[0]?.[1].body)).toEqual(payload);
  } finally {
    window.removeEventListener("commerce:unauthorized", unauthorized);
  }
});
