import { z } from "zod";
import { requestParsed, requestVoid } from "../api-client";
import type { PLPInformation, PLPProductPage, PLPProductParams } from "../types";
import {
  categoryInformationSchema,
  categorySchema,
  eventSchema,
  homeCategoryChipSchema,
  homeSectionSchema,
  marketSchema,
  plpInformationSchema,
  plpProductPageSchema,
  plpProductSchema,
  productSchema,
  reviewSchema,
  reviewSummarySchema,
} from "./contracts/schemas";
import { normalizePublicProduct } from "./normalizers/contracts";
import { resolvedHomeCardSchema } from "./home-placements";

const productDetailSchema = z.object({
  product: productSchema,
  lowest_price: z.number().int().nonnegative().optional(),
  delivery_type: z.string().optional(),
  delivery_label: z.string().optional(),
  delivery: z.object({
    shipping_fee: z.number().int().nonnegative().optional(),
    expected_ship_date: z.string(),
    expected_arrival_date: z.string(),
    expected_arrival_label: z.string(),
  }).optional(),
  today_shipping_available: z.boolean().optional(),
});

const marketShelfSchema = z.object({
  mode: z.enum(["PLATFORM_RECOMMENDED", "NEWEST"]),
  items: z.array(plpProductSchema),
});

const similarProductsSchema = z.object({
  items: z.array(plpProductSchema),
});

const pdpSectionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("overview") }),
  z.object({ type: z.literal("market-shelf"), shelf: marketShelfSchema.transform((shelf) => ({
    ...shelf, items: shelf.items.map(normalizePublicProduct),
  })) }),
  z.object({ type: z.literal("reviews") }),
  z.object({ type: z.literal("review-banner"), banner: resolvedHomeCardSchema }),
  z.object({ type: z.literal("details") }),
  z.object({ type: z.literal("similar-products"), products: z.array(plpProductSchema).transform((items) => items.map(normalizePublicProduct)) }),
]);

const pdpScreenSchema = z.object({
  detail: productDetailSchema.transform(normalizeProductDetail),
  sections: z.array(z.unknown()).transform((sections) => sections.flatMap((section) => {
    const parsed = pdpSectionSchema.safeParse(section);
    return parsed.success ? [parsed.data] : [];
  })).refine((sections) => sections.some(({ type }) => type === "overview"), "상품 구매 영역이 필요합니다."),
});

export type PDPScreen = z.infer<typeof pdpScreenSchema>;
export type PDPSection = z.infer<typeof pdpSectionSchema>;

function normalizeProductDetail(detail: z.infer<typeof productDetailSchema>) {
  return normalizePublicProduct({
    ...detail.product,
    discount_price: detail.product.discount_price || discountPriceFromLowest(detail.product.base_price, detail.lowest_price),
    shipping_type: detail.product.shipping_type || detail.delivery_type || "NORMAL",
    delivery_type: detail.delivery_type ?? detail.product.delivery_type,
    delivery_label: detail.delivery_label ?? detail.product.delivery_label,
    delivery: detail.delivery,
    today_shipping_available: detail.today_shipping_available ?? detail.product.today_shipping_available,
  });
}

const parseProducts = async (path: string) =>
  (await requestParsed(z.array(plpProductSchema), path)).map(normalizePublicProduct);

export const catalogApi = {
  listMarkets: (params: { sort?: "new" | "popular" | "trending" | "new-products"; limit?: number; offset?: number } = {}) => {
    const search = new URLSearchParams();
    if (params.sort) search.set("sort", params.sort);
    if (params.limit) search.set("limit", String(params.limit));
    if (params.offset) search.set("offset", String(params.offset));
    const query = search.toString();
    return requestParsed(z.array(marketSchema), `/api/v1/markets${query ? `?${query}` : ""}`);
  },
  listCategories: () => requestParsed(z.array(categorySchema), "/api/v1/categories"),
  getPLPInformation: (): Promise<PLPInformation> =>
    requestParsed(plpInformationSchema, "/api/v1/plp-information"),
  listPLPProducts: async (params: PLPProductParams = {}, token?: string): Promise<PLPProductPage> => {
    const page = await requestParsed(plpProductPageSchema, plpProductsPath(params), { token });
    return { ...page, items: page.items.map(normalizePublicProduct) };
  },
  listCategoryTree: () => requestParsed(z.array(categorySchema), "/api/v1/categories/tree"),
  getMarket: (id: number) => requestParsed(marketSchema, `/api/v1/markets/${id}`),
  getMarketFollowStatus: (token: string, id: number) =>
    requestParsed(z.object({ following: z.boolean() }), `/api/v1/markets/${id}/follow`, { token }),
  followMarket: (token: string, id: number) =>
    requestVoid(`/api/v1/markets/${id}/follow`, { method: "POST", token }),
  unfollowMarket: (token: string, id: number) =>
    requestVoid(`/api/v1/markets/${id}/follow`, { method: "DELETE", token }),
  getCategoryInformation: async (params: { category?: string; page?: number; pageSize?: number }) => {
    const search = new URLSearchParams({
      page: String(params.page ?? 1),
      page_size: String(params.pageSize ?? 8),
    });
    if (params.category) search.set("category", params.category);
    const information = await requestParsed(
      categoryInformationSchema,
      `/api/v1/category-information?${search.toString()}`,
    );
    return {
      ...information,
      products: information.products.map(normalizePublicProduct),
      realtime_popular_carousel: {
        ...information.realtime_popular_carousel,
        products: information.realtime_popular_carousel.products.map(normalizePublicProduct),
      },
    };
  },
  listEvents: () => requestParsed(z.array(eventSchema), "/api/v1/events"),
  listHomeSections: () => requestParsed(z.array(homeSectionSchema), "/api/v1/home/sections"),
  listHomeCategoryChips: () => requestParsed(z.array(homeCategoryChipSchema), "/api/v1/home/category-chips"),
  getEvent: (id: number) => requestParsed(eventSchema, `/api/v1/events/${id}`),
  listProducts: (params?: { categoryID?: number; marketID?: number; sort?: string; q?: string }) => {
    const search = new URLSearchParams();
    if (params?.marketID) search.set("marketID", String(params.marketID));
    if (params?.categoryID) search.set("categoryID", String(params.categoryID));
    if (params?.sort) search.set("sort", params.sort);
    if (params?.q) search.set("q", params.q);
    const query = search.toString();
    return parseProducts(`/api/v1/products${query ? `?${query}` : ""}`);
  },
  listPopularProducts: (params: { limit?: number; offset?: number } = {}) => {
    const search = new URLSearchParams();
    if (params.limit) search.set("limit", String(params.limit));
    if (params.offset !== undefined) search.set("offset", String(params.offset));
    const query = search.toString();
    return parseProducts(`/api/v1/products/popular${query ? `?${query}` : ""}`);
  },
  listPromotionProducts: () => parseProducts("/api/v1/products/promotions"),
  listLatestProducts: () => parseProducts("/api/v1/products/latest"),
  getProduct: (id: number, token?: string) =>
    requestParsed(productDetailSchema, `/api/v1/products/${id}`, { token }).then(normalizeProductDetail),
  getPDPScreen: (id: number, token?: string | null, signal?: AbortSignal) =>
    requestParsed(pdpScreenSchema, `/api/v1/products/${id}/screen`, { token, signal, credentials: "include", cache: "no-store" }),
  getProductReviews: (id: number) =>
    requestParsed(z.array(reviewSchema), `/api/v1/products/${id}/reviews`),
  getProductReviewSummary: (id: number) =>
    requestParsed(reviewSummarySchema, `/api/v1/products/${id}/reviews/summary`),
  getProductMarketShelf: async (id: number, limit = 10) => {
    const shelf = await requestParsed(marketShelfSchema, `/api/v1/products/${id}/market-shelf?limit=${limit}`);
    return { ...shelf, items: shelf.items.map(normalizePublicProduct) };
  },
  getSimilarProducts: async (id: number, limit = 10) => {
    const shelf = await requestParsed(similarProductsSchema, `/api/v1/products/${id}/similar?limit=${limit}`);
    return { items: shelf.items.map(normalizePublicProduct) };
  },
};

function discountPriceFromLowest(basePrice: number, lowestPrice?: number): number {
  return lowestPrice !== undefined && lowestPrice < basePrice ? lowestPrice : 0;
}

function plpProductsPath(params: PLPProductParams): string {
  const search = new URLSearchParams();
  if (params.categoryIDs?.length) search.set("category_ids", params.categoryIDs.join(","));
  if (params.marketId) search.set("market_id", String(params.marketId));
  if (params.minPrice) search.set("min_price", String(params.minPrice));
  if (params.maxPrice) search.set("max_price", String(params.maxPrice));
  if (params.shipping) search.set("shipping", params.shipping);
  if (params.onSale) search.set("on_sale", "true");
  if (params.inStock) search.set("in_stock", "true");
  if (params.tagChip) search.set("tag_chip", params.tagChip);
  if (params.sort) search.set("sort", params.sort);
  if (params.page) search.set("page", String(params.page));
  if (params.pageSize) search.set("page_size", String(params.pageSize));
  const query = search.toString();
  return `/api/v1/plp-products${query ? `?${query}` : ""}`;
}
