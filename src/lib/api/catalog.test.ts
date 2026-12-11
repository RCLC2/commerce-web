import { afterEach, describe, expect, it, vi } from "vitest";
import { catalogApi } from "./catalog";

afterEach(() => vi.unstubAllGlobals());

describe("catalogApi backend contracts", () => {
  it("sends member auth for coupon-aware product surfaces", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        items: [], page: 1, page_size: 24, total: 0, total_pages: 0,
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        product: {
          id: 1, market_id: 2, category_id: 3, name: "상품", description: "", base_price: 10_000, status: "SELLING",
          coupon_lowest_price: 8_000,
          best_coupon_quote: { coupon_id: 9, user_coupon_id: 90, code: "OWNED", name: "보유 쿠폰", source: "OWNED", discount_amount: 2_000, discounted_amount: 8_000, issue_required: false },
        },
      }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await catalogApi.listPLPProducts({}, "member-token");
    await expect(catalogApi.getProduct(1, "member-token")).resolves.toMatchObject({
      coupon_lowest_price: 8_000,
      best_coupon_quote: { source: "OWNED", user_coupon_id: 90 },
    });

    for (const call of fetchMock.mock.calls) {
      expect((call[1]?.headers as Headers).get("Authorization")).toBe("Bearer member-token");
    }
  });

  it("keeps the backend estimated arrival date in the product detail", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      product: { id: 1, market_id: 2, category_id: 3, name: "상품", description: "", base_price: 10_000, status: "SELLING" },
      delivery: { expected_ship_date: "2026-09-28", expected_arrival_date: "2026-09-29", expected_arrival_label: "09/29 도착 예정", type: "NORMAL", label: "일반배송", carrier: "택배", shipping_fee: 0 },
    }), { status: 200 })));

    await expect(catalogApi.getProduct(1)).resolves.toMatchObject({ delivery: { expected_arrival_date: "2026-09-29" } });
  });

  it("reads member-aware PDP sections in server order and ignores unknown types", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({
      detail: { product: { id: 1, market_id: 2, category_id: 3, name: "상품", description: "", base_price: 10_000, status: "SELLING" } },
      sections: [{ type: "overview" }, { type: "future-pdp-block" }, { type: "details" }, { type: "reviews" }],
    }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(catalogApi.getPDPScreen(1, "member-token")).resolves.toMatchObject({
      detail: { id: 1 },
      sections: [{ type: "overview" }, { type: "details" }, { type: "reviews" }],
    });
    expect(fetchMock.mock.calls[0][0]).toContain("/api/v1/products/1/screen");
    expect(new Headers(fetchMock.mock.calls[0][1].headers).get("Authorization")).toBe("Bearer member-token");
  });

  it("loads popular products when the Elasticsearch display returns null badge chips", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify([{
      id: 1,
      market_id: 2,
      category_id: 3,
      name: "상품",
      description: "",
      base_price: 10_000,
      status: "SELLING",
      market: { id: 2, name: "마켓" },
      tag_chips: null,
    }]), { status: 200 })));

    await expect(catalogApi.listPopularProducts()).resolves.toMatchObject([{ id: 1, tag_chips: [] }]);
  });

  it("rejects product badge tones outside the public five-tone contract", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify([{
      id: 1,
      market_id: 2,
      category_id: 3,
      name: "상품",
      description: "설명",
      base_price: 10_000,
      status: "SELLING",
      market: { id: 2, name: "마켓" },
      tag_chips: [{ code: "PROMOTION", label: "프로모션", tone: "promotion" }],
    }]), { status: 200 })));

    try {
      await catalogApi.listPopularProducts();
      throw new Error("expected listPopularProducts to fail");
    } catch (error) {
      expect(error).toMatchObject({ kind: "contract", endpoint: "/api/v1/products/popular" });
      expect((error as { issues: Array<{ path: PropertyKey[] }> }).issues[0]?.path)
        .toEqual([0, "tag_chips", 0, "tone"]);
    }
  });

  it("keeps home category chip 404 errors visible", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("not found", { status: 404 })));
    await expect(catalogApi.listHomeCategoryChips()).rejects.toMatchObject({ status: 404 });
  });

  it("requests explicitly popular markets for discovery surfaces", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await catalogApi.listMarkets({ sort: "popular", limit: 12 });
    expect(fetchMock.mock.calls[0][0]).toContain("/api/v1/markets?sort=popular&limit=12");
  });

  it("passes limit and offset when paging popular products", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await catalogApi.listPopularProducts({ limit: 12, offset: 24 });

    expect(fetchMock.mock.calls[0][0]).toContain("/api/v1/products/popular?limit=12&offset=24");
  });

  it.each(["trending", "new-products"] as const)("requests %s market discovery rankings", async (sort) => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([{
      id: 3,
      name: "발견 마켓",
      description: "새로운 스타일",
      follower_count: 120,
      recent_follower_count: 14,
      new_product_count: 8,
      status: "OPEN",
    }]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const markets = await catalogApi.listMarkets({ sort, limit: 12 });

    expect(fetchMock.mock.calls[0][0]).toContain(`/api/v1/markets?sort=${sort}&limit=12`);
    expect(markets[0]).toMatchObject({ recent_follower_count: 14, new_product_count: 8 });
  });

  it("loads the two PDP shelves from their dedicated routes", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ mode: "PLATFORM_RECOMMENDED", items: [] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ items: [] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await catalogApi.getProductMarketShelf(7, 8);
    await catalogApi.getSimilarProducts(7, 12);

    expect(fetchMock.mock.calls.map((call) => new URL(String(call[0])).pathname + new URL(String(call[0])).search)).toEqual([
      "/api/v1/products/7/market-shelf?limit=8",
      "/api/v1/products/7/similar?limit=12",
    ]);
  });

  it("does not replace category, PLP, product, or event 404 responses", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(new Response("not found", { status: 404 }))));
    await expect(catalogApi.getCategoryInformation({ category: "outer" })).rejects.toMatchObject({ status: 404 });
    await expect(catalogApi.getPLPInformation()).rejects.toMatchObject({ status: 404 });
    await expect(catalogApi.getProduct(1)).rejects.toMatchObject({ status: 404 });
    await expect(catalogApi.getEvent(1)).rejects.toMatchObject({ status: 404 });
  });

  it("accepts events whose exposure schedule is open", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify([{
      id: 1, title: "상시 이벤트", subtitle: "", image_url: "", link_url: "", status: "ACTIVE",
      starts_at: null, ends_at: null,
    }]), { status: 200 })));
    const events = await catalogApi.listEvents();
    expect(events[0]).toMatchObject({ starts_at: null, ends_at: null });
  });

  it("reads and mutates market follow state through the same route", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ following: false }), { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(catalogApi.getMarketFollowStatus("token", 3)).resolves.toEqual({ following: false });
    await catalogApi.followMarket("token", 3);
    await catalogApi.unfollowMarket("token", 3);

    expect(fetchMock.mock.calls.map((call) => {
      const url = new URL(String(call[0]));
      return [url.pathname, call[1]?.method ?? "GET"];
    })).toEqual([
      ["/api/v1/markets/3/follow", "GET"],
      ["/api/v1/markets/3/follow", "POST"],
      ["/api/v1/markets/3/follow", "DELETE"],
    ]);
  });
});
