"use client";

import { useEffect, useRef, type RefObject } from "react";
import { homeScreenApi } from "@/lib/api/home-screen";
import { useSessionStore } from "@/lib/session-store";
import type { Product } from "@/lib/types";
import { ProductCard } from "./product-card";

const minimumRatio = 0.5;
const viewDuration = 1_000;
const retryDelay = 1_000;
const observerOptions = { threshold: minimumRatio, trackVisibility: true, delay: 100 };

export type RecommendationObservationItem = {
  token: string;
  position: number;
};

export function ObservedHomeRecommendationCard({
  product,
  observation,
  displayPosition,
  authenticated,
  memberID,
  attempted,
}: {
  product: Product;
  observation: RecommendationObservationItem;
  displayPosition: number;
  authenticated: boolean;
  memberID: number | null;
  attempted: RefObject<Set<string>>;
}) {
  const targetRef = useRef<HTMLElement | null>(null);
  const productID = product.id;
  const { token, position } = observation;

  useEffect(() => {
    const target = targetRef.current;
    const key = `${token}:${productID}`;
    if (!target || typeof IntersectionObserver !== "function" || typeof IntersectionObserverEntry !== "function"
      || !("isVisible" in IntersectionObserverEntry.prototype) || attempted.current.has(key)) return;

    const delivery = new AbortController();
    const seen = attempted.current;
    let dwellTimer: ReturnType<typeof setTimeout> | undefined;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let observationStart = 0;
    let awaitingConfirmation = false;

    function currentBearer() {
      const session = useSessionStore.getState();
      if (delivery.signal.aborted || !target?.isConnected || document.visibilityState !== "visible"
        || !session.hydrated || Boolean(session.accessToken) !== authenticated || session.memberID !== memberID) return;
      return session.accessToken;
    }

    function cancelDwell() {
      if (dwellTimer !== undefined) clearTimeout(dwellTimer);
      dwellTimer = undefined;
    }

    function pauseObservation() {
      cancelDwell();
      awaitingConfirmation = false;
      observer.takeRecords();
      observer.disconnect();
    }

    function observeVisibleDocument() {
      pauseObservation();
      if (document.visibilityState !== "visible" || seen.has(key)) return;
      observationStart = performance.now();
      if (target) observer.observe(target);
    }

    function send(retry: boolean) {
      const bearer = currentBearer();
      if (bearer === undefined) return;
      const payload = { token, items: [{ product_id: productID, position, display_position: displayPosition }] };
      void homeScreenApi.recordRecommendationObservation(payload, bearer, delivery.signal).then((result) => {
        const latestBearer = currentBearer();
        if (!retry && latestBearer !== undefined && (result === "retryable" || (result === "unauthorized" && latestBearer !== bearer))) {
          retryTimer = setTimeout(() => send(true), retryDelay);
        }
      });
    }

    function handleEntries(entries: IntersectionObserverEntry[]) {
      if (document.visibilityState !== "visible" || seen.has(key)) return;
      let confirmed = false;
      for (const entry of entries) {
        if (entry.target !== target || entry.time < observationStart) continue;
        const visible = "isVisible" in entry && entry.isVisible === true && entry.isIntersecting && entry.intersectionRatio >= minimumRatio;
        if (!visible) {
          awaitingConfirmation = false;
          confirmed = false;
          cancelDwell();
        } else if (awaitingConfirmation) {
          confirmed = true;
        } else if (dwellTimer === undefined) {
          const confirmingTimer = setTimeout(() => confirmView(confirmingTimer), viewDuration);
          dwellTimer = confirmingTimer;
        }
      }
      if (!confirmed || currentBearer() === undefined) return;
      seen.add(key);
      pauseObservation();
      send(false);
    }

    function confirmView(confirmingTimer: ReturnType<typeof setTimeout>) {
      handleEntries(observer.takeRecords());
      if (dwellTimer === undefined) return;
      // A queued exit and re-entry may already have scheduled a fresh dwell.
      if (dwellTimer !== confirmingTimer) return;
      dwellTimer = undefined;
      if (!target || currentBearer() === undefined || seen.has(key)) return;
      // Visibility reports can be delayed. Re-observe to require a sample after the dwell.
      awaitingConfirmation = true;
      observationStart = performance.now();
      observer.unobserve(target);
      observer.observe(target);
    }

    const observer = new IntersectionObserver(handleEntries, observerOptions);
    document.addEventListener("visibilitychange", observeVisibleDocument);
    observeVisibleDocument();
    return () => {
      delivery.abort();
      document.removeEventListener("visibilitychange", observeVisibleDocument);
      pauseObservation();
      if (retryTimer !== undefined) clearTimeout(retryTimer);
    };
  }, [attempted, authenticated, displayPosition, memberID, position, productID, token]);

  return <ProductCard articleRef={targetRef} product={product} />;
}
