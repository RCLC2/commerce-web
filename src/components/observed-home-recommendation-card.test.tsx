import { act, cleanup, render, screen } from "@testing-library/react";
import type { Ref } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { homeScreenApi } from "@/lib/api/home-screen";
import { useSessionStore } from "@/lib/session-store";
import type { Product } from "@/lib/types";
import { ObservedHomeRecommendationCard } from "./observed-home-recommendation-card";

vi.mock("./product-card", () => ({
  ProductCard: ({ articleRef }: { articleRef: Ref<HTMLElement> }) => <article ref={articleRef}>A product</article>,
}));

class VisibilityObserver {
  static current: VisibilityObserver;
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  takeRecords = vi.fn<() => IntersectionObserverEntry[]>(() => []);

  constructor(private readonly callback: IntersectionObserverCallback, readonly options: IntersectionObserverInit) {
    VisibilityObserver.current = this;
  }

  next(ratio: number, isVisible = true) {
    const target = screen.getByRole("article");
    const bounds = target.getBoundingClientRect();
    const entry = {
      target,
      time: performance.now(),
      isIntersecting: ratio > 0,
      intersectionRatio: ratio,
      boundingClientRect: bounds,
      intersectionRect: bounds,
      rootBounds: null,
      isVisible,
    };
    this.callback([entry], this as unknown as IntersectionObserver);
  }
}

class VisibilityEntry {
  get isVisible() { return false; }
}

const product = { id: 11 } as Product;
const observation = { token: "home-decision", position: 24 };
const originalBearer = "member-token";
const props = { product, observation, displayPosition: 2, memberID: 7, authenticated: true };
let visibility: DocumentVisibilityState;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  vi.stubGlobal("IntersectionObserver", VisibilityObserver);
  vi.stubGlobal("IntersectionObserverEntry", VisibilityEntry);
  visibility = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
  vi.spyOn(homeScreenApi, "recordRecommendationObservation").mockResolvedValue("accepted");
  useSessionStore.setState({ hydrated: true, accessToken: originalBearer, memberID: props.memberID });
});

afterEach(() => {
  cleanup();
  useSessionStore.setState({ hydrated: true, accessToken: null, memberID: null });
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function changeVisibility(state: DocumentVisibilityState) {
  visibility = state;
  document.dispatchEvent(new Event("visibilitychange"));
}

describe("home recommendation visibility", () => {
  it("requires one continuous second and preserves a dwell across equal-metadata rerenders", () => {
    const attempted = { current: new Set<string>() };
    const { rerender } = render(<ObservedHomeRecommendationCard {...props} attempted={attempted} />);
    const observer = VisibilityObserver.current;
    expect(observer.options).toMatchObject({ threshold: 0.5, trackVisibility: true, delay: 100 });

    act(() => {
      observer.next(0.5);
      vi.advanceTimersByTime(700);
      observer.next(0.49);
      observer.next(0.5);
      vi.advanceTimersByTime(500);
    });
    rerender(<ObservedHomeRecommendationCard {...props} observation={{ ...observation }} attempted={attempted} />);
    expect(VisibilityObserver.current).toBe(observer);
    act(() => vi.advanceTimersByTime(499));
    expect(homeScreenApi.recordRecommendationObservation).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
      observer.next(0.5);
    });
    expect(homeScreenApi.recordRecommendationObservation).toHaveBeenCalledExactlyOnceWith({
      token: observation.token,
      items: [{ product_id: 11, position: 24, display_position: 2 }],
    }, originalBearer, expect.any(AbortSignal));

    act(() => {
      observer.next(0.1);
      observer.next(0.9);
      vi.advanceTimersByTime(1_001);
    });
    expect(homeScreenApi.recordRecommendationObservation).toHaveBeenCalledTimes(1);
  });

  it("starts a fresh dwell after the tab returns to visible", () => {
    render(<ObservedHomeRecommendationCard {...props} attempted={{ current: new Set() }} />);
    const observer = VisibilityObserver.current;
    act(() => {
      observer.next(0.8);
      vi.advanceTimersByTime(800);
      changeVisibility("hidden");
      vi.advanceTimersByTime(2_000);
      changeVisibility("visible");
      observer.next(0.8);
      vi.advanceTimersByTime(999);
    });
    expect(homeScreenApi.recordRecommendationObservation).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
      observer.next(0.8);
    });
    expect(homeScreenApi.recordRecommendationObservation).toHaveBeenCalledTimes(1);
  });

  it("restarts dwell when an overlay occludes a geometrically intersecting card", () => {
    render(<ObservedHomeRecommendationCard {...props} attempted={{ current: new Set() }} />);
    const observer = VisibilityObserver.current;
    act(() => {
      observer.next(1);
      vi.advanceTimersByTime(700);
      observer.next(1, false);
      vi.advanceTimersByTime(1_100);
      observer.next(1);
      vi.advanceTimersByTime(999);
    });
    expect(homeScreenApi.recordRecommendationObservation).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
      observer.next(1);
    });
    expect(homeScreenApi.recordRecommendationObservation).toHaveBeenCalledTimes(1);
  });

  it("waits for a fresh visibility sample and restarts dwell after a delayed occlusion", () => {
    render(<ObservedHomeRecommendationCard {...props} attempted={{ current: new Set() }} />);
    const observer = VisibilityObserver.current;
    act(() => {
      observer.next(1);
      vi.advanceTimersByTime(1_000);
    });
    expect(observer.unobserve).toHaveBeenCalledTimes(1);
    expect(observer.observe).toHaveBeenCalledTimes(2);
    expect(homeScreenApi.recordRecommendationObservation).not.toHaveBeenCalled();
    act(() => observer.next(1, false));
    expect(homeScreenApi.recordRecommendationObservation).not.toHaveBeenCalled();
    act(() => {
      observer.next(1);
      vi.advanceTimersByTime(999);
      observer.next(1);
    });
    expect(homeScreenApi.recordRecommendationObservation).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
      observer.next(1);
    });
    expect(homeScreenApi.recordRecommendationObservation).toHaveBeenCalledTimes(1);
  });

  it("cancels a pending confirmation if the tab is hidden", () => {
    render(<ObservedHomeRecommendationCard {...props} attempted={{ current: new Set() }} />);
    const observer = VisibilityObserver.current;
    act(() => {
      observer.next(1);
      vi.advanceTimersByTime(1_000);
      changeVisibility("hidden");
      observer.next(1);
      changeVisibility("visible");
      observer.next(1);
    });
    expect(homeScreenApi.recordRecommendationObservation).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1_000);
      observer.next(1);
    });
    expect(homeScreenApi.recordRecommendationObservation).toHaveBeenCalledTimes(1);
  });

  it("renders cards without observing them when visibility tracking is unavailable", () => {
    const createObserver = vi.fn();
    vi.stubGlobal("IntersectionObserver", createObserver);
    vi.stubGlobal("IntersectionObserverEntry", class {});
    render(<ObservedHomeRecommendationCard {...props} attempted={{ current: new Set() }} />);
    expect(screen.getByRole("article")).toBeVisible();
    expect(createObserver).not.toHaveBeenCalled();
    expect(homeScreenApi.recordRecommendationObservation).not.toHaveBeenCalled();
  });

  it("does not send stale observation tokens after an audience change or an unmount", () => {
    const { rerender, unmount } = render(<ObservedHomeRecommendationCard {...props} attempted={{ current: new Set() }} />);
    act(() => {
      VisibilityObserver.current.next(0.6);
      useSessionStore.setState({ accessToken: "other-token", memberID: 8 });
      vi.advanceTimersByTime(1_000);
    });
    expect(homeScreenApi.recordRecommendationObservation).not.toHaveBeenCalled();
    rerender(<ObservedHomeRecommendationCard {...props} memberID={8} attempted={{ current: new Set() }} />);
    act(() => {
      VisibilityObserver.current.next(0.6);
      vi.advanceTimersByTime(1_000);
    });
    unmount();
    act(() => vi.advanceTimersByTime(1_000));
    expect(homeScreenApi.recordRecommendationObservation).not.toHaveBeenCalled();
  });

  it("retries a transient delivery error at most once", async () => {
    const record = vi.mocked(homeScreenApi.recordRecommendationObservation);
    record.mockResolvedValue("retryable");
    render(<ObservedHomeRecommendationCard {...props} attempted={{ current: new Set() }} />);
    act(() => {
      VisibilityObserver.current.next(1);
      vi.advanceTimersByTime(1_000);
      VisibilityObserver.current.next(1);
    });
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(record).toHaveBeenCalledTimes(2);
    expect(record.mock.calls[1]).toEqual(record.mock.calls[0]);
  });

  it("preserves an in-flight observation and retries once with the same member's refreshed bearer", async () => {
    const record = vi.mocked(homeScreenApi.recordRecommendationObservation);
    let finishFirst: ((result: "unauthorized") => void) | undefined;
    record
      .mockReturnValueOnce(new Promise((resolve) => { finishFirst = resolve; }))
      .mockResolvedValueOnce("accepted");
    render(<ObservedHomeRecommendationCard {...props} attempted={{ current: new Set() }} />);
    act(() => {
      VisibilityObserver.current.next(1);
      vi.advanceTimersByTime(1_000);
      VisibilityObserver.current.next(1);
    });
    const [payload, bearer, signal] = record.mock.calls[0];
    expect(bearer).toBe(originalBearer);
    act(() => useSessionStore.setState({ accessToken: "fresh-token" }));
    expect(signal.aborted).toBe(false);

    await act(async () => {
      finishFirst?.("unauthorized");
      await vi.advanceTimersByTimeAsync(1_001);
    });
    expect(record).toHaveBeenCalledTimes(2);
    expect(record.mock.calls[1]).toEqual([payload, "fresh-token", signal]);
  });
});
