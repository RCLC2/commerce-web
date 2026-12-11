"use client";

import { Select } from "./ui/input";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Bookmark, Camera, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Heart, MessageSquareText, Minus, Plus, ShoppingBag, SlidersHorizontal, Star } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-client";
import type { PDPScreen, PDPSection } from "@/lib/api/catalog";
import { getEffectiveToken } from "@/lib/auth-token";
import {
  availableOptionQuantity,
  clampOptionQuantity,
  findNewMatchingCartItem,
  firstSellableOption,
  includesProduct,
} from "@/lib/product-engagement";
import { resolveProductDetailHtml } from "@/lib/product-detail-html";
import { queryKeys } from "@/lib/query-keys";
import { useSessionStore } from "@/lib/session-store";
import type { Product, ProductOption } from "@/lib/types";
import { discountRate, formatPrice } from "@/lib/utils";
import { ApiErrorState } from "./api-error-state";
import { CollapsibleProductDetail } from "./collapsible-product-detail";
import { PDPReviewBanner } from "./home-placement-cards";
import { PageJumpControls } from "./page-jump-controls";
import { PageLayout } from "./page-layout";
import { PDPShelfSection } from "./pdp-merchandising-sections";
import { SafeImage } from "./safe-image";
import { Button } from "./ui/button";
import { BackButton } from "./ui/back-button";
import { EmptyState, InlineLoadingState, LoadingSpinner, LoadingState, Toast } from "./ui/feedback";
import { BottomSheet } from "./ui/overlay";

class CartPreflightError extends Error {
  constructor(cause: unknown) {
    super(`담기 전 장바구니를 확인하지 못했습니다. ${apiErrorMessage(cause)}`);
    this.name = "CartPreflightError";
  }
}

export function ProductDetailExperience({ productId, initialScreen }: { productId: number; initialScreen?: PDPScreen }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const token = useSessionStore((state) => state.accessToken);
  const memberID = useSessionStore((state) => state.memberID);
  const hydrated = useSessionStore((state) => state.hydrated);
  const effectiveToken = getEffectiveToken(token);
  const [quantity, setQuantity] = useState(1);
  const [optionID, setOptionID] = useState<number | null>(null);
  const [activeImage, setActiveImage] = useState(0);
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);
  const [showFloatingPurchase, setShowFloatingPurchase] = useState(false);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const dragStartX = useRef<number | null>(null);
  const purchasePanelRef = useRef<HTMLElement | null>(null);

  const screenQuery = useQuery({
    queryKey: queryKeys.pdpScreen(productId, memberID),
    queryFn: ({ signal }) => api.getPDPScreen(productId, effectiveToken, signal),
    initialData: effectiveToken ? undefined : initialScreen,
    enabled: hydrated,
  });
  const screen = screenQuery.data;
  const showsReviews = screen?.sections.some(({ type }) => type === "reviews");
  const reviewsQuery = useQuery({
    queryKey: queryKeys.productReviews(productId),
    queryFn: () => api.getProductReviews(productId),
    enabled: showsReviews === true,
  });
  const summaryQuery = useQuery({
    queryKey: [...queryKeys.productReviews(productId), "summary"],
    queryFn: () => api.getProductReviewSummary(productId),
    enabled: showsReviews === true,
  });
  const likedProductsQuery = useQuery({
    queryKey: queryKeys.likedProducts(memberID),
    queryFn: () => api.listLikedProducts(effectiveToken ?? ""),
    enabled: Boolean(effectiveToken),
    refetchOnMount: "always",
  });
  const wishlistQuery = useQuery({
    queryKey: queryKeys.wishlist(memberID),
    queryFn: () => api.listWishlistedProducts(effectiveToken ?? ""),
    enabled: Boolean(effectiveToken),
    refetchOnMount: "always",
  });

  const product = screen?.detail;
  const reviews = reviewsQuery.data ?? [];
  const summary = summaryQuery.data;
  const liked = includesProduct(likedProductsQuery.data, productId);
  const wishlisted = includesProduct(wishlistQuery.data, productId);
  const productSellable = product?.status === "SELLING" && product.in_stock !== false;
  const selectedOption = useMemo(
    () => {
      if (!productSellable) return undefined;
      const options = product?.options;
      return options?.find((option) =>
        option.id === optionID && availableOptionQuantity(option) > 0)
        ?? firstSellableOption(options);
    },
    [optionID, product?.options, productSellable],
  );
  const availableQuantity = availableOptionQuantity(selectedOption);
  const purchaseQuantity = clampOptionQuantity(quantity, selectedOption);

  const addCart = useMutation({
    mutationFn: async () => {
      if (!effectiveToken || !selectedOption || availableQuantity === 0) {
        throw new Error("현재 담을 수 있는 상품 옵션이 없습니다.");
      }
      const input = {
        product_id: productId,
        option_id: selectedOption.id,
        quantity: purchaseQuantity,
      };
      let before: Awaited<ReturnType<typeof api.listCart>>;
      try {
        before = await api.listCart(effectiveToken);
      } catch (error) {
        throw new CartPreflightError(error);
      }
      try {
        await api.addCartItem(effectiveToken, input);
        return { reconciled: false };
      } catch (error) {
        try {
          const after = await api.listCart(effectiveToken);
          if (findNewMatchingCartItem(before, after, input)) {
            return { reconciled: true };
          }
        } catch {
          // Preserve the original add failure when reconciliation also fails.
        }
        throw error;
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.cart(memberID) });
    },
  });

  function handleCartAction() {
    if (addCart.isPending) return;
    if (!effectiveToken) {
      router.push(`/login?next=${encodeURIComponent(`/products/${productId}`)}`);
      return;
    }
    if (addCart.isSuccess) {
      router.push("/cart");
      return;
    }
    if (addCart.error instanceof CartPreflightError) {
      addCart.reset();
      addCart.mutate();
      return;
    }
    if (addCart.isError) {
      router.push("/cart");
      return;
    }
    addCart.mutate();
  }
  function handleOption(option: number) {
    if (addCart.isPending) return;
    addCart.reset();
    setOptionID(option);
    setQuantity(1);
  }
  function handleQuantity(next: number) {
    if (addCart.isPending) return;
    const nextQuantity = clampOptionQuantity(next, selectedOption);
    if (nextQuantity === purchaseQuantity) return;
    addCart.reset();
    setQuantity(nextQuantity);
  }
  const likeMutation = useMutation({
    mutationFn: async (target: boolean) => {
      if (!effectiveToken) throw new Error("로그인이 필요합니다.");
      if (target) await api.addLike(effectiveToken, productId);
      else await api.removeLike(effectiveToken, productId);
    },
    onSuccess: (_data, target) => {
      setToast({ tone: "success", message: target ? "좋아요에 추가했습니다." : "좋아요를 취소했습니다." });
      return queryClient.invalidateQueries({ queryKey: queryKeys.likedProducts(memberID) });
    },
  });
  const wishlistMutation = useMutation({
    mutationFn: async (target: boolean) => {
      if (!effectiveToken) throw new Error("로그인이 필요합니다.");
      if (target) await api.addWishlist(effectiveToken, productId);
      else await api.removeWishlist(effectiveToken, productId);
    },
    onSuccess: (_data, target) => {
      setToast({ tone: "success", message: target ? "찜한 상품에 추가했습니다." : "찜을 해제했습니다." });
      return queryClient.invalidateQueries({ queryKey: queryKeys.wishlist(memberID) });
    },
  });

  function handleProtectedEngagement(action: "like" | "wishlist") {
    if (!effectiveToken) {
      router.push(`/login?next=/products/${productId}`);
      return;
    }
    if (likeMutation.isPending || wishlistMutation.isPending) return;
    if (action === "like") {
      likeMutation.reset();
      likeMutation.mutate(!liked);
      return;
    }
    wishlistMutation.reset();
    wishlistMutation.mutate(!wishlisted);
  }

  async function retryLike() {
    if (likedProductsQuery.isError) {
      await likedProductsQuery.refetch();
      return;
    }
    if (!likeMutation.isError || likeMutation.variables === undefined) return;
    const target = likeMutation.variables;
    const result = await likedProductsQuery.refetch();
    if (!result.isSuccess) return;
    if (includesProduct(result.data, productId) === target) {
      likeMutation.reset();
      return;
    }
    likeMutation.mutate(target);
  }

  async function retryWishlist() {
    if (wishlistQuery.isError) {
      await wishlistQuery.refetch();
      return;
    }
    if (!wishlistMutation.isError || wishlistMutation.variables === undefined) return;
    const target = wishlistMutation.variables;
    const result = await wishlistQuery.refetch();
    if (!result.isSuccess) return;
    if (includesProduct(result.data, productId) === target) {
      wishlistMutation.reset();
      return;
    }
    wishlistMutation.mutate(target);
  }

  const likeError = likedProductsQuery.error ?? likeMutation.error;
  const wishlistError = wishlistQuery.error ?? wishlistMutation.error;
  const engagementLoading = Boolean(effectiveToken) && (likedProductsQuery.isFetching || wishlistQuery.isFetching);

  useEffect(() => {
    const imageCount = product?.images?.length ?? 0;
    if (imageCount <= 1) return;
    const timer = window.setInterval(() => {
      setActiveImage((current) => (current + 1) % imageCount);
    }, 5_000);
    return () => window.clearInterval(timer);
  }, [product?.images?.length]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    function updateFloatingPurchase() {
      const panel = purchasePanelRef.current;
      if (!panel) return;
      setShowFloatingPurchase(window.innerWidth < 768 || panel.getBoundingClientRect().bottom < 80);
    }
    updateFloatingPurchase();
    window.addEventListener("scroll", updateFloatingPurchase, { passive: true });
    window.addEventListener("resize", updateFloatingPurchase);
    return () => {
      window.removeEventListener("scroll", updateFloatingPurchase);
      window.removeEventListener("resize", updateFloatingPurchase);
    };
  }, [product]);

  if (!screen && screenQuery.isError) {
    return (
      <PageLayout variant="product-detail">
        <BackButton fallbackHref="/products" />
        <ApiErrorState className="mt-4" error={screenQuery.error} onRetry={() => void screenQuery.refetch()} />
      </PageLayout>
    );
  }
  if (!screen || !product) {
    return <PageLayout variant="product-detail"><BackButton fallbackHref="/products" /><LoadingState className="mt-4" label="상품을 불러오는 중입니다." /></PageLayout>;
  }

  const showsDetails = screen.sections.some(({ type }) => type === "details");

  const images = product.images?.length
    ? [...product.images].sort((a, b) => a.sort_order - b.sort_order)
    : [{ url: product.image_url ?? "/images/fashion-placeholder.svg", alt_text: product.name, sort_order: 0 }];
  const safeImageIndex = Math.min(activeImage, images.length - 1);
  const detailHtml = resolveProductDetailHtml(product);
  const price = product.discount_price || product.base_price;
  const saleRate = discountRate(product.base_price, product.discount_price);
  const couponQuote = product.best_coupon_quote;
  const couponPrice = product.coupon_lowest_price || couponQuote?.discounted_amount;

  function moveImage(delta: number) {
    setActiveImage((current) => (current + delta + images.length) % images.length);
  }

  function startImageDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (images.length <= 1) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStartX.current = event.clientX;
    setIsDraggingImage(true);
    setDragOffsetX(0);
  }

  function updateImageDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (dragStartX.current === null) return;
    const delta = event.clientX - dragStartX.current;
    setDragOffsetX(Math.max(-180, Math.min(180, delta)));
  }

  function finishImageDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (dragStartX.current === null) return;
    const delta = event.clientX - dragStartX.current;
    dragStartX.current = null;
    setIsDraggingImage(false);
    setDragOffsetX(0);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (Math.abs(delta) >= 48) moveImage(delta > 0 ? -1 : 1);
  }

  function cancelImageDrag() {
    dragStartX.current = null;
    setIsDraggingImage(false);
    setDragOffsetX(0);
  }

  const renderSection = (section: PDPSection) => {
    switch (section.type) {
      case "overview":
        return (
          <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_360px] lg:grid-cols-[minmax(0,620px)_420px] lg:justify-between">
            <section>
              <div
                className="group relative aspect-square touch-pan-y select-none overflow-hidden rounded-surface bg-surface-subtle cursor-grab active:cursor-grabbing"
                aria-roledescription="슬라이드 목록"
                onPointerDown={startImageDrag}
                onPointerMove={updateImageDrag}
                onPointerUp={finishImageDrag}
                onPointerCancel={cancelImageDrag}
              >
                <div
                  className={`absolute inset-0 ${isDraggingImage ? "" : "transition-transform duration-200 ease-out"}`}
                  style={{
                    transform: `translate3d(${dragOffsetX}px, 0, 0)`,
                    opacity: 1 - Math.min(Math.abs(dragOffsetX) / 720, 0.2),
                  }}
                >
                  <SafeImage
                    src={images[safeImageIndex]?.url}
                    alt={images[safeImageIndex]?.alt_text || product.name}
                    fill
                    priority={safeImageIndex === 0}
                    sizes="(max-width: 768px) 100vw, 55vw"
                    className="pointer-events-none select-none object-cover"
                  />
                </div>
                {images.length > 1 ? (
                  <>
                    <GalleryButton label="이전 이미지" side="left" onClick={() => moveImage(-1)}><ChevronLeft size={22} /></GalleryButton>
                    <GalleryButton label="다음 이미지" side="right" onClick={() => moveImage(1)}><ChevronRight size={22} /></GalleryButton>
                    <span className="absolute bottom-3 right-3 rounded-full bg-black/65 px-3 py-1 text-xs font-bold text-content-inverse">
                      {safeImageIndex + 1} / {images.length}
                    </span>
                  </>
                ) : null}
              </div>
              {images.length > 1 ? (
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label="상품 이미지 썸네일">
                  {images.map((image, index) => (
                    <Button variant="ghost" size="icon"
                      key={`${image.url}-${index}`}
                      type="button"
                      className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-control border-2 ${index === safeImageIndex ? "border-action-primary" : "border-transparent"}`}
                      onClick={() => setActiveImage(index)}
                      aria-label={`${index + 1}번 이미지 보기`}
                    >
                      <SafeImage src={image.url} alt="" fill sizes="64px" className="object-cover" />
                    </Button>
                  ))}
                </div>
              ) : null}
            </section>

            <aside ref={purchasePanelRef} className="md:sticky md:top-24 md:flex md:self-stretch md:flex-col">
              <div className="border-b border-border-subtle pb-5">
                <Link href={`/markets/${product.market_id}`} className="inline-flex items-center gap-1 text-sm font-bold text-content-secondary hover:text-action-primary">
                  {product.market_name ?? `마켓 ${product.market_id}`}
                  <ChevronRight size={16} className="shrink-0 text-content-tertiary" aria-hidden="true" />
                </Link>
                <h1 className="mt-2 text-2xl font-bold leading-tight">{product.name}</h1>
                {showsReviews ? (
                  <Link href={`/products/${product.id}/reviews`} className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm text-content-secondary hover:text-action-primary" aria-label="상품 리뷰 모두 보기">
                    <Star size={16} className="fill-brand text-action-primary" aria-hidden="true" />
                    {summaryQuery.isLoading ? (
                      <span className="inline-flex" role="status" aria-label="별점을 불러오는 중입니다."><LoadingSpinner className="size-4" aria-hidden="true" /></span>
                    ) : summaryQuery.isError || !summary ? (
                      <span>별점 정보를 불러오지 못했습니다.</span>
                    ) : (
                      <>
                        <span className="font-bold">{summary.average_rating.toFixed(1)}</span>
                        <span>{summary.review_count.toLocaleString("ko-KR")}개 리뷰</span>
                      </>
                    )}
                    <ChevronRight size={15} aria-hidden="true" />
                  </Link>
                ) : null}
                <div className="mt-5 flex items-baseline gap-2">
                  {saleRate > 0 ? <span className="text-2xl font-bold text-action-primary">{saleRate}%</span> : null}
                  <span className="text-3xl font-bold">{formatPrice(price)}</span>
                </div>
                {saleRate > 0 ? <p className="mt-1 text-sm text-content-secondary line-through">{formatPrice(product.base_price)}</p> : null}
                {couponQuote && couponPrice ? (
                  <div className="mt-3 rounded-control border border-promotion/20 bg-promotion-subtle px-3 py-2.5 text-promotion">
                    <p className="text-xs font-bold">{couponQuote.source === "OWNED" ? "보유 쿠폰 적용 시" : couponQuote.issue_required ? "쿠폰을 받으면" : "쿠폰 적용 시"}</p>
                    <p className="mt-0.5 text-xl font-bold">{formatPrice(couponPrice)}</p>
                  </div>
                ) : null}
                <div className="mt-4 rounded-control border border-border-subtle bg-surface-subtle px-3 py-3 text-sm" aria-label="배송 안내">
                  <dl className="space-y-2">
                    <div className="flex gap-4">
                      <dt className="w-14 shrink-0 font-bold text-content-secondary">배송비</dt>
                      <dd className="font-bold">{product.delivery?.shipping_fee !== undefined ? product.delivery.shipping_fee === 0 ? "무료배송" : formatPrice(product.delivery.shipping_fee) : "주문서에서 확인"}</dd>
                    </div>
                    {product.delivery_label ? (
                      <div className="flex gap-4">
                        <dt className="w-14 shrink-0 font-bold text-content-secondary">배송 안내</dt>
                        <dd className="font-bold">{product.delivery_label}</dd>
                      </div>
                    ) : null}
                  </dl>
                </div>
              </div>

              <div className="py-5">
                {product.summary_description ? <p className="text-sm leading-6 text-content-secondary">{product.summary_description}</p> : showsDetails ? (
                  <Link href="#product-details" className="inline-flex min-h-11 items-center gap-2 text-sm text-content-secondary underline-offset-4 hover:text-content-primary hover:underline">
                    상품 상세 정보 보기 <ChevronDown size={16} className="shrink-0" aria-hidden="true" />
                  </Link>
                ) : null}
              </div>
              <div className="relative mb-4 border-b border-border-subtle pb-3">
                <p className="text-xs font-bold text-action-primary">구매 옵션</p>
                <h2 className="mt-1 text-base font-bold">옵션과 수량을 확인하세요</h2>
              </div>
              <PurchaseControls
                  selectionInSheet
                  selectionOpen={purchaseOpen}
                  product={product}
                  selectedOption={selectedOption}
                  quantity={purchaseQuantity}
                  availableQuantity={availableQuantity}
                  liked={liked}
                  wishlisted={wishlisted}
                  cartPending={addCart.isPending}
                  likePending={likeMutation.isPending}
                  wishlistPending={wishlistMutation.isPending}
                  likeReady={!effectiveToken || (likedProductsQuery.isSuccess && !likedProductsQuery.isFetching)}
                  wishlistReady={!effectiveToken || (wishlistQuery.isSuccess && !wishlistQuery.isFetching)}
                  engagementLoading={engagementLoading}
                  likeError={likeError ? `좋아요 상태를 처리하지 못했습니다. ${apiErrorMessage(likeError)}` : undefined}
                  wishlistError={wishlistError ? `찜 상태를 처리하지 못했습니다. ${apiErrorMessage(wishlistError)}` : undefined}
                  added={addCart.isSuccess}
                  cartError={addCart.isError ? addCart.error instanceof CartPreflightError ? addCart.error.message : `장바구니 반영 여부를 확인하지 못했습니다. ${apiErrorMessage(addCart.error)}` : undefined}
                  cartRetrySafe={addCart.error instanceof CartPreflightError}
                  authenticated={Boolean(effectiveToken)}
                  onOption={handleOption}
                  onQuantity={handleQuantity}
                  onLike={() => handleProtectedEngagement("like")}
                  onWishlist={() => handleProtectedEngagement("wishlist")}
                  onRetryLike={retryLike}
                  onRetryWishlist={retryWishlist}
                  onCart={() => { if (addCart.isSuccess || (addCart.isError && !(addCart.error instanceof CartPreflightError))) handleCartAction(); else setPurchaseOpen(true); }}
              />
            </aside>
          </div>
        );
      case "market-shelf":
        return (
          <PDPShelfSection
            eyebrow="이 마켓의 추천"
            title={`${product.market_name ?? "이 마켓"}의 추천 상품`}
            description={section.shelf.mode === "NEWEST" ? "이 마켓에 새로 등록된 상품 순으로 보여드려요." : "플랫폼 추천 순서로 엄선한 이 마켓의 상품이에요."}
            products={section.shelf.items}
          />
        );
      case "reviews":
        return (
          <section className="mt-10 border-y border-border-subtle py-7" aria-labelledby="review-carousel-title">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold tracking-normal text-action-primary">구매 후기</p>
                <h2 id="review-carousel-title" className="mt-1 text-2xl font-bold">상품 리뷰</h2>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <Link href={`/products/${product.id}/reviews`} className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-action-primary hover:text-action-primary-pressed">
                  모두보기 <ChevronRight size={16} aria-hidden="true" />
                </Link>
                {summary ? (
                  <div className="text-right text-sm font-bold text-content-secondary">
                    <p>리뷰 {summary.review_count.toLocaleString("ko-KR")}개</p>
                    <p className="mt-1 flex items-center justify-end gap-1 text-xs">
                      <Camera size={13} aria-hidden="true" />
                      포토 리뷰 {(summary.photo_review_count ?? 0).toLocaleString("ko-KR")}개
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
            {reviewsQuery.isLoading ? <InlineLoadingState className="mt-5" label="리뷰를 불러오는 중입니다." /> : null}
            {reviewsQuery.isError ? <p className="mt-5 rounded-control border border-status-negative-border bg-status-negative-subtle p-3 text-sm font-bold text-status-negative" role="alert">리뷰를 불러오지 못했습니다.</p> : null}
            {!reviewsQuery.isLoading && !reviewsQuery.isError ? (
              <div className="no-scrollbar mt-5 flex snap-x gap-4 overflow-x-auto pb-3">
                {reviews.length ? reviews.map((review) => {
                  const reviewImage = review.images?.[0];
                  const reviewImageURL = reviewImage?.thumbnail_url || reviewImage?.detail_url || reviewImage?.url;
                  return (
                    <article key={review.id} className="w-[88vw] max-w-md shrink-0 snap-start rounded-surface border border-border-subtle bg-surface-raised p-5 shadow-card">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-xs font-bold text-content-secondary">
                            {(review.reviewer_name ?? "구매자").slice(-4, -2)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold">{review.reviewer_name ?? "구매자"}</p>
                            <p className="mt-0.5 text-xs text-content-secondary">
                              {review.created_at ? new Date(review.created_at).toLocaleDateString("ko-KR") : "작성일 미제공"}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 text-action-primary">
                          <Star size={15} className="fill-brand" />
                          <span className="text-sm font-bold">{review.rating.toFixed(1)}</span>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                        {review.verified_purchase ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-status-positive-subtle px-2 py-1 font-bold text-status-positive">
                            <BadgeCheck size={13} />
                            구매 인증
                          </span>
                        ) : null}
                        {review.option?.value ? (
                          <span className="rounded-full bg-surface-subtle px-2 py-1 font-bold text-content-secondary">
                            {review.option.name}: {review.option.value}
                          </span>
                        ) : null}
                        {review.height_at_time ? <span className="rounded-full bg-surface-subtle px-2 py-1 text-content-secondary">{review.height_at_time}cm</span> : null}
                        {review.weight_at_time ? <span className="rounded-full bg-surface-subtle px-2 py-1 text-content-secondary">{review.weight_at_time}kg</span> : null}
                      </div>

                      <div className={`mt-3 ${reviewImageURL ? "grid grid-cols-[1fr_88px] gap-3" : ""}`}>
                        <p className="line-clamp-4 text-sm leading-6 text-content-secondary">{review.content}</p>
                        {reviewImageURL ? (
                          <div className="relative h-[88px] overflow-hidden rounded-lg bg-surface-subtle">
                            <SafeImage src={reviewImageURL} alt="리뷰 첨부 이미지" fill sizes="88px" className="object-cover" />
                          </div>
                        ) : null}
                      </div>
                    </article>
                  );
                }) : (
                  <EmptyState
                    className="w-full"
                    icon={<MessageSquareText className="size-7" />}
                    title="아직 등록된 리뷰가 없습니다"
                    description="첫 번째 구매 후기를 남겨 다른 고객의 선택을 도와주세요."
                  />
                )}
              </div>
            ) : null}
          </section>
        );
      case "review-banner":
        return <PDPReviewBanner card={section.banner} token={effectiveToken} memberID={memberID} />;
      case "details":
        return (
          <section id="product-details" className="scroll-mt-24 pt-10">
            <div className="mx-auto max-w-3xl">
              <h2 className="text-2xl font-bold">상품 상세 정보</h2>
              <CollapsibleProductDetail
                key={product.id}
                className="mt-6 overflow-hidden rounded-surface border border-border-subtle bg-surface-raised text-content-primary"
                html={detailHtml}
              />
            </div>
          </section>
        );
      case "similar-products":
        return (
          <PDPShelfSection
            eyebrow="비슷한 상품"
            title="비슷한 상품 추천"
            description="카테고리, 스타일, 가격대를 함께 살펴 골랐어요."
            products={section.products}
          />
        );
    }
  };

  return (
    <PageLayout variant="product-detail">
      <BackButton fallbackHref="/products" className="mb-3" />
      {screen.sections.map((section) => <Fragment key={section.type}>{renderSection(section)}</Fragment>)}
      <PageJumpControls />

      <div
        className={`fixed inset-x-0 bottom-[var(--commerce-bottom-nav-height)] z-[var(--commerce-z-sticky)] border-t border-border-subtle bg-surface-raised/95 px-4 py-3 backdrop-blur transition ${showFloatingPurchase ? "opacity-100" : "pointer-events-none translate-y-full opacity-0"}`}
        aria-hidden={!showFloatingPurchase}
        role="group"
        aria-label="빠른 구매"
      >
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-2">
          <div className="hidden min-w-0 flex-1 sm:block"><p className="truncate text-xs font-bold text-content-secondary">{product.name}</p><p className="font-bold">{formatPrice(price + (selectedOption?.additional_price ?? 0))} · {purchaseQuantity}개</p></div>
          <Button className="shrink-0" variant="secondary" onClick={() => setPurchaseOpen(true)} tabIndex={showFloatingPurchase ? 0 : -1}><SlidersHorizontal size={18} /> 옵션·수량</Button>
          <Button className="min-w-0 flex-1 sm:max-w-64" onClick={() => { if (addCart.isSuccess || (addCart.isError && !(addCart.error instanceof CartPreflightError))) handleCartAction(); else setPurchaseOpen(true); }} aria-haspopup={addCart.isSuccess || (addCart.isError && !(addCart.error instanceof CartPreflightError)) ? undefined : "dialog"} aria-expanded={purchaseOpen} disabled={addCart.isPending || !selectedOption} tabIndex={showFloatingPurchase ? 0 : -1}>
            {addCart.isSuccess ? <CheckCircle2 size={19} /> : <ShoppingBag size={19} />}
            {addCart.isPending ? "담는 중" : addCart.isSuccess || (addCart.isError && !(addCart.error instanceof CartPreflightError)) ? "장바구니 확인" : "구매 옵션 선택"}
          </Button>
          {addCart.isError ? <p className="basis-full text-right text-xs font-bold text-action-primary">{addCart.error instanceof CartPreflightError ? addCart.error.message : "담기 결과가 불명확합니다. 장바구니에서 확인해주세요."}</p> : null}
        </div>
      </div>

      <BottomSheet open={purchaseOpen} onClose={() => { if (!addCart.isPending) setPurchaseOpen(false); }} title="구매 옵션" description={product.name} className="mx-auto max-w-lg">
        <PurchaseControls
          product={product}
          selectedOption={selectedOption}
          quantity={purchaseQuantity}
          availableQuantity={availableQuantity}
          liked={liked}
          wishlisted={wishlisted}
          cartPending={addCart.isPending}
          likePending={likeMutation.isPending}
          wishlistPending={wishlistMutation.isPending}
          likeReady={!effectiveToken || (likedProductsQuery.isSuccess && !likedProductsQuery.isFetching)}
          wishlistReady={!effectiveToken || (wishlistQuery.isSuccess && !wishlistQuery.isFetching)}
          engagementLoading={engagementLoading}
          likeError={likeError ? `좋아요 상태를 처리하지 못했습니다. ${apiErrorMessage(likeError)}` : undefined}
          wishlistError={wishlistError ? `찜 상태를 처리하지 못했습니다. ${apiErrorMessage(wishlistError)}` : undefined}
          added={addCart.isSuccess}
          cartError={addCart.isError ? addCart.error instanceof CartPreflightError ? addCart.error.message : `장바구니 반영 여부를 확인하지 못했습니다. ${apiErrorMessage(addCart.error)}` : undefined}
          cartRetrySafe={addCart.error instanceof CartPreflightError}
          authenticated={Boolean(effectiveToken)}
          onOption={handleOption}
          onQuantity={handleQuantity}
          onLike={() => handleProtectedEngagement("like")}
          onWishlist={() => handleProtectedEngagement("wishlist")}
          onRetryLike={retryLike}
          onRetryWishlist={retryWishlist}
          onCart={handleCartAction}
        />
      </BottomSheet>
      {toast ? (
        <div className="pointer-events-none fixed inset-x-4 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-[var(--commerce-z-modal)] flex justify-center">
          <Toast tone={toast.tone} className="pointer-events-auto max-w-md">{toast.message}</Toast>
        </div>
      ) : null}
    </PageLayout>
  );
}

function GalleryButton({ label, side, onClick, children }: { label: string; side: "left" | "right"; onClick: () => void; children: React.ReactNode }) {
  return (
    <Button variant="ghost" size="icon"
      type="button"
      className={`absolute top-1/2 -translate-y-1/2 rounded-full bg-surface-raised/90 p-2 shadow-card transition hover:bg-surface-raised ${side === "left" ? "left-3" : "right-3"}`}
      aria-label={label}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

type PurchaseControlsProps = {
  selectionInSheet?: boolean;
  selectionOpen?: boolean;
  product: Product;
  selectedOption?: ProductOption;
  quantity: number;
  availableQuantity: number;
  liked: boolean;
  wishlisted: boolean;
  cartPending: boolean;
  likePending: boolean;
  wishlistPending: boolean;
  likeReady: boolean;
  wishlistReady: boolean;
  engagementLoading: boolean;
  likeError?: string;
  wishlistError?: string;
  added: boolean;
  cartError?: string;
  cartRetrySafe: boolean;
  authenticated: boolean;
  onOption: (id: number) => void;
  onQuantity: (quantity: number) => void;
  onLike: () => void;
  onWishlist: () => void;
  onRetryLike: () => void;
  onRetryWishlist: () => void;
  onCart: () => void;
};

function PurchaseControls(props: PurchaseControlsProps) {
  const opensSelection = props.selectionInSheet && !props.added && !(props.cartError && !props.cartRetrySafe);
  return (
    <div className="space-y-4">
      {props.selectionInSheet ? <div className="rounded-control bg-surface-subtle p-4 text-sm"><p className="font-bold">{props.selectedOption?.option_value ?? "판매 가능한 옵션 없음"}</p><div className="mt-2 flex items-center justify-between gap-3"><span className="text-content-secondary">수량 {props.quantity}개</span><strong>{formatPrice(((props.product.discount_price || props.product.base_price) + (props.selectedOption?.additional_price ?? 0)) * props.quantity)}</strong></div></div> : <>
        <label className="block text-sm font-bold">
          옵션
          <Select
            className="mt-2 h-12 w-full rounded-control border border-border-interactive bg-surface-raised px-3 text-sm outline-none focus:border-foreground"
            value={props.selectedOption?.id ?? ""}
            onChange={(event) => props.onOption(Number(event.target.value))}
            disabled={props.cartPending}
          >
            {!props.selectedOption ? <option value="">판매 가능한 옵션 없음</option> : null}
            {props.product.options?.map((option) => (
              <option key={option.id} value={option.id} disabled={availableOptionQuantity(option) <= 0}>
                {option.option_value}{availableOptionQuantity(option) <= 0 ? " (품절)" : ""}
              </option>
            ))}
          </Select>
        </label>
        {!props.selectedOption ? <p className="rounded-control border border-status-warning-border bg-status-warning-subtle px-3 py-2 text-sm font-bold text-status-warning" role="status">현재 구매 가능한 옵션이 없습니다.</p> : null}
        <div className="flex items-center justify-between rounded-control border border-border-subtle p-3">
          <span className="text-sm font-bold">수량</span>
          <div className="flex items-center gap-3">
            <Button variant="secondary" size="icon" disabled={props.cartPending || props.quantity <= 1} onClick={() => props.onQuantity(Math.max(1, props.quantity - 1))} aria-label="수량 줄이기"><Minus size={16} /></Button>
            <span className="w-6 text-center font-bold">{props.quantity}</span>
            <Button variant="secondary" size="icon" disabled={props.cartPending || props.quantity >= props.availableQuantity} onClick={() => props.onQuantity(Math.min(props.availableQuantity, props.quantity + 1))} aria-label="수량 늘리기"><Plus size={16} /></Button>
          </div>
        </div>
        <div className="flex items-center justify-between px-1 text-sm">
          <span className="text-content-secondary">결제 예정 금액</span>
          <strong className="text-lg">{formatPrice(((props.product.discount_price || props.product.base_price) + (props.selectedOption?.additional_price ?? 0)) * props.quantity)}</strong>
        </div>
      </>}
      <div className="grid grid-cols-[56px_56px_1fr] gap-2">
        <Button variant="secondary" size="lg" aria-label={props.liked ? "좋아요 취소" : "좋아요"} title={props.liked ? "좋아요 취소" : "좋아요"} onClick={props.onLike} disabled={props.likePending || props.wishlistPending || (props.authenticated && !props.likeReady)}>
          <Heart size={20} className={props.liked ? "fill-brand text-action-primary" : ""} />
        </Button>
        <Button variant="secondary" size="lg" aria-label={props.wishlisted ? "찜 해제" : "찜하기"} title={props.wishlisted ? "찜 해제" : "찜하기"} onClick={props.onWishlist} disabled={props.likePending || props.wishlistPending || (props.authenticated && !props.wishlistReady)}>
          <Bookmark size={20} className={props.wishlisted ? "fill-brand text-action-primary" : ""} />
        </Button>
        <Button size="lg" onClick={props.onCart} disabled={props.cartPending || !props.selectedOption} aria-haspopup={opensSelection ? "dialog" : undefined} aria-expanded={opensSelection ? props.selectionOpen : undefined}>
          {props.added ? <CheckCircle2 size={19} /> : <ShoppingBag size={19} />}
          {opensSelection ? "옵션·수량 선택" : props.cartPending ? "담는 중" : !props.authenticated ? "로그인 후 담기" : props.added || (props.cartError && !props.cartRetrySafe) ? "장바구니 확인" : props.cartRetrySafe ? "다시 담기" : "장바구니 담기"}
        </Button>
      </div>
      {props.engagementLoading ? <InlineLoadingState className="min-h-0 justify-start border-0 bg-transparent px-0 py-0 text-xs font-bold" label="좋아요와 찜 상태를 확인하는 중입니다." /> : null}
      {props.likeError ? <div className="rounded-control border border-status-negative-border bg-status-negative-subtle px-3 py-2 text-sm" role="alert"><p className="font-bold text-status-negative">{props.likeError}</p><Button className="mt-2" size="sm" variant="secondary" onClick={props.onRetryLike}>좋아요 다시 시도</Button></div> : null}
      {props.wishlistError ? <div className="rounded-control border border-status-negative-border bg-status-negative-subtle px-3 py-2 text-sm" role="alert"><p className="font-bold text-status-negative">{props.wishlistError}</p><Button className="mt-2" size="sm" variant="secondary" onClick={props.onRetryWishlist}>찜 다시 시도</Button></div> : null}
      {props.cartError ? <div className="rounded-control border border-status-negative-border bg-status-negative-subtle px-3 py-2 text-sm" role="alert"><p className="font-bold text-status-negative">{props.cartError}</p><Button className="mt-2" size="sm" variant="secondary" onClick={props.onCart}>{props.cartRetrySafe ? "다시 담기" : "장바구니 확인"}</Button></div> : null}
      {props.likePending || props.wishlistPending ? <InlineLoadingState className="min-h-0 justify-start border-0 bg-transparent px-0 py-0 text-xs font-bold" label="상품 상태를 저장하는 중입니다." /> : null}
      {props.added ? <p className="rounded-control border border-status-positive-border bg-status-positive-subtle px-3 py-2 text-center text-sm font-bold text-status-positive" role="status">상품을 담았습니다. 버튼을 다시 누르면 장바구니로 이동합니다.</p> : null}
    </div>
  );
}
