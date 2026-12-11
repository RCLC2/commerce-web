import { afterEach, expect, it, vi } from "vitest";
import { homeScreenApi } from "./home-screen";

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
