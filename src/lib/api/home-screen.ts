import { z } from "zod";
import { requestParsed, requestVoid } from "../api-client";
import type { Product } from "../types";
import { eventSchema, homeCategoryChipSchema, plpMarketSummarySchema, productSchema } from "./contracts/schemas";
import { resolvedHomeCardSchema } from "./home-placements";
import { normalizePublicProduct } from "./normalizers/contracts";

const endpoint = "/api/v1/home/screen";
const homeProductsSchema: z.ZodType<Product[]> = z.array(productSchema.extend({
  market: plpMarketSummarySchema.optional(),
})).transform((products) => products.map(normalizePublicProduct));

export const homeRecommendationPageSchema = z.object({
  products: homeProductsSchema,
  next_offset: z.number().int().positive().optional(),
});

const homeScreenSectionSchema = z.discriminatedUnion("type", [
  z.object({ id: z.string(), type: z.literal("events"), events: z.array(eventSchema), unavailable: z.boolean() }),
  z.object({ id: z.string(), type: z.literal("categories"), chips: z.array(homeCategoryChipSchema), unavailable: z.boolean() }),
  z.object({ id: z.string(), type: z.literal("context-card"), card: resolvedHomeCardSchema }),
  z.object({ id: z.string(), type: z.literal("feature-card"), card: resolvedHomeCardSchema }),
  z.object({
    id: z.string(),
    type: z.literal("product-carousel"),
    title: z.string(),
    description: z.string(),
    products: homeProductsSchema,
    edge_chevrons: z.boolean(),
    unavailable: z.boolean(),
  }),
  z.object({ id: z.string(), type: z.literal("carousel-message"), unavailable: z.boolean() }),
  z.object({
    id: z.string(),
    type: z.literal("recommendations"),
    title: z.string(),
    description: z.string(),
    page: homeRecommendationPageSchema.optional(),
  }),
]);

const sectionTypes = new Set<string>(homeScreenSectionSchema.options.map((section) => section.shape.type.value));
const sectionIdentifier = z.object({ type: z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,47}$/) });

export const homeScreenSchema = z.object({
  sections: z.array(z.unknown()),
  layout_revision_id: z.number().int().positive().optional(),
}).transform(({ sections, layout_revision_id }) => {
  const supported: HomeScreenSection[] = [];
  const skipped: Array<{ type: string; reason: "invalid_payload" | "unknown_type" }> = [];
  for (const section of sections) {
    const parsed = homeScreenSectionSchema.safeParse(section);
    if (parsed.success) {
      supported.push(parsed.data);
    } else if (skipped.length < 12) {
      const type = sectionIdentifier.safeParse(section).data?.type ?? "unidentified";
      skipped.push({ type, reason: sectionTypes.has(type) ? "invalid_payload" : "unknown_type" });
    }
  }
  return { sections: supported, skipped, layout_revision_id };
});

export type HomeScreen = z.infer<typeof homeScreenSchema>;
export type HomeScreenSection = z.infer<typeof homeScreenSectionSchema>;
export type HomeRecommendationPage = z.infer<typeof homeRecommendationPageSchema>;

export const homeScreenApi = {
  homeScreen: async (requestID: string, token?: string | null, signal?: AbortSignal) => {
    const screen = await requestParsed(homeScreenSchema, endpoint, {
      method: "POST", token, signal, credentials: "include", body: JSON.stringify({ request_id: requestID }),
    });
    if (screen.skipped.length) {
      void requestVoid(`${endpoint}/observations`, {
        method: "POST", keepalive: true,
        body: JSON.stringify({ layout_revision_id: screen.layout_revision_id, sections: screen.skipped }),
      }).catch(() => undefined);
    }
    return screen;
  },
  homeRecommendationPage: (offset: number, token?: string | null, signal?: AbortSignal) =>
    requestParsed(homeRecommendationPageSchema, `${endpoint}/recommendations?offset=${offset}`, {
      token, signal, credentials: "include",
    }),
};
