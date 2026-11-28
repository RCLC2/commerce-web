import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import type { Product, Review, ReviewSummary } from "@/lib/types";
import { ProductReviewsPage } from "./product-reviews-page";

vi.mock("./safe-image", () => ({
  SafeImage: ({ alt }: { alt: string }) => <div role="img" aria-label={alt} />,
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("shows the public review summary and every review entry", async () => {
  const product: Product = {
    id: 1,
    market_id: 2,
    category_id: 3,
    name: "린넨 셔츠",
    description: "상품 설명",
    base_price: 39_000,
    discount_price: 35_000,
    shipping_type: "NORMAL",
    popularity_score: 0,
    status: "SELLING",
  };
  const review: Review = {
    id: 11,
    product_id: 1,
    rating: 4.5,
    content: "핏이 좋아요.",
    reviewer_name: "김구매",
    verified_purchase: true,
    images: [
      { id: 1, media_asset_id: 101, url: "/review-1.jpg", sort_order: 0, is_representative: true, content_type: "image/jpeg", size_bytes: 100 },
      { id: 2, media_asset_id: 102, url: "/review-2.jpg", sort_order: 1, is_representative: false, content_type: "image/jpeg", size_bytes: 100 },
    ],
  };
  const summary: ReviewSummary = {
    product_id: 1,
    review_count: 1,
    average_rating: 4.5,
    photo_review_count: 0,
    rating_distribution: { "4.5": 1 },
  };
  vi.spyOn(api, "getProductReviews").mockResolvedValue([review]);
  vi.spyOn(api, "getProductReviewSummary").mockResolvedValue(summary);

  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ProductReviewsPage productId={1} initialProduct={product} />
    </QueryClientProvider>,
  );

  expect(await screen.findByRole("heading", { name: "상품 리뷰" })).toBeVisible();
  expect(await screen.findByText("핏이 좋아요.")).toBeVisible();
  expect(screen.getByText("구매 인증")).toBeVisible();
  expect(screen.getByRole("link", { name: /상품으로 돌아가기/ })).toHaveAttribute("href", "/products/1");
  expect(screen.getByRole("progressbar", { name: "5점 리뷰 비율" })).toHaveAttribute("aria-valuenow", "1");
  expect(screen.getByRole("button", { name: "2번 리뷰 사진 보기" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "리뷰 사진 1 크게 보기" }));
  expect(screen.getByRole("dialog", { name: "리뷰 첨부 사진" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "다음 리뷰 사진" }));
  expect(within(screen.getByRole("dialog", { name: "리뷰 첨부 사진" })).getAllByText("2 / 2")).toHaveLength(2);
});

it("filters reviews by the selected rating and restores the full list", async () => {
  const product: Product = {
    id: 1, market_id: 2, category_id: 3, name: "린넨 셔츠", description: "",
    base_price: 39_000, discount_price: 0, shipping_type: "NORMAL", popularity_score: 0, status: "SELLING",
  };
  vi.spyOn(api, "getProductReviews").mockResolvedValue([
    { id: 1, product_id: 1, rating: 5, content: "좋아요", images: [] },
    { id: 2, product_id: 1, rating: 4, content: "보통이에요", images: [] },
  ] as Review[]);
  vi.spyOn(api, "getProductReviewSummary").mockResolvedValue({ product_id: 1, review_count: 2, average_rating: 4.5, rating_distribution: { "5": 1, "4": 1 } });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><ProductReviewsPage productId={1} initialProduct={product} /></QueryClientProvider>);

  expect(await screen.findByText("보통이에요")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "5점 리뷰 1개 보기" }));
  expect(screen.getByText("좋아요")).toBeVisible();
  expect(screen.queryByText("보통이에요")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "전체 리뷰 보기" }));
  expect(screen.getByText("보통이에요")).toBeVisible();
});

it("scrolls to and highlights the linked review after the reviews load", async () => {
  const scrollIntoView = vi.fn();
  const original = Object.getOwnPropertyDescriptor(Element.prototype, "scrollIntoView");
  Object.defineProperty(Element.prototype, "scrollIntoView", { configurable: true, value: scrollIntoView });
  window.history.replaceState(null, "", "#review-22");
  try {
    const product: Product = {
      id: 1, market_id: 2, category_id: 3, name: "린넨 셔츠", description: "",
      base_price: 39_000, discount_price: 0, shipping_type: "NORMAL", popularity_score: 0, status: "SELLING",
    };
    const olderReview = { id: 11, product_id: 1, rating: 4, content: "첫 번째 리뷰" };
    vi.spyOn(api, "getProduct").mockResolvedValue(product);
    vi.spyOn(api, "getProductReviews").mockResolvedValue([
      olderReview,
      { id: 22, product_id: 1, rating: 5, content: "링크된 리뷰" },
    ]);
    vi.spyOn(api, "getProductReviewSummary").mockResolvedValue({ product_id: 1, review_count: 2, average_rating: 4.5 });
    const client = new QueryClient();
    client.setQueryData(queryKeys.productReviews(1), [olderReview]);
    render(<QueryClientProvider client={client}><ProductReviewsPage productId={1} initialProduct={product} /></QueryClientProvider>);

    const target = (await screen.findByText("링크된 리뷰")).closest("article");
    expect(target).toHaveAttribute("id", "review-22");
    expect(target).toHaveClass("border-action-primary");
    expect(screen.getByText("첫 번째 리뷰").closest("article")).toHaveClass("border-border-subtle");
    await waitFor(() => expect(scrollIntoView.mock.contexts).toEqual([target]));
  } finally {
    window.history.replaceState(null, "", window.location.pathname);
    if (original) Object.defineProperty(Element.prototype, "scrollIntoView", original);
    else Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  }
});
