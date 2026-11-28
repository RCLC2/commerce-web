"use client";

import { PageHeading } from "./ui/page-heading";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Shirt } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ApiErrorState } from "@/components/api-error-state";
import { EquipmentSlider } from "@/components/today-outfit/equipment-slider";
import { OutfitProductList } from "@/components/today-outfit/outfit-product-list";
import { WeatherPanel, type WeatherLocationMode } from "@/components/today-outfit/weather-panel";
import { api } from "@/lib/api";
import { ApiError, shouldRetryApiError } from "@/lib/api-client";
import { readTodayOutfitCache, todayOutfitWeatherKey, writeTodayOutfitCache } from "@/lib/today-outfit-cache";
import { outfitProductAnchorID, type TodayOutfitWeather } from "@/lib/today-outfit";
import { createFallbackWeatherForecast, normalizeCoordinates, parseWeatherForecast } from "@/lib/weather";
import { PageLayout } from "./page-layout";

const SEOUL_COORDINATES = { latitude: 37.57, longitude: 126.98 };
const LOCATION_TIMEOUT = 5_000;

export function TodayOutfitPage() {
  const [coordinates, setCoordinates] = useState(SEOUL_COORDINATES);
  const [locationMode, setLocationMode] = useState<WeatherLocationMode>("seoul");
  const [locationReady, setLocationReady] = useState(false);
  const [activeLookID, setActiveLookID] = useState<number | null>(null);
  const [selection, setSelection] = useState<{ lookID: number; productID: number } | null>(null);
  const queryClient = useQueryClient();
  const refreshRequested = useRef(false);
  const fallbackForecast = useMemo(() => createFallbackWeatherForecast(), []);

  useEffect(() => {
    function finishLocationLookup() {
      window.clearTimeout(fallbackTimer);
      setLocationReady(true);
    }

    const fallbackTimer = window.setTimeout(finishLocationLookup, navigator.geolocation ? LOCATION_TIMEOUT : 0);
    navigator.geolocation?.getCurrentPosition(
      (position) => {
        const nextCoordinates = normalizeCoordinates(position.coords.latitude, position.coords.longitude);
        if (nextCoordinates) {
          setCoordinates(nextCoordinates);
          setLocationMode("current");
        }
        finishLocationLookup();
      },
      finishLocationLookup,
      { enableHighAccuracy: false, timeout: LOCATION_TIMEOUT, maximumAge: 15 * 60 * 1000 },
    );
    return () => window.clearTimeout(fallbackTimer);
  }, []);

  const weatherQuery = useQuery({
    queryKey: ["today-outfit-weather", coordinates.latitude, coordinates.longitude],
    queryFn: () => fetchWeather(coordinates),
    staleTime: 15 * 60 * 1000,
    retry: 1,
  });
  const forecast = weatherQuery.data ?? fallbackForecast;
  const {
    temperature,
    apparentTemperature,
    weatherCode,
    precipitationProbability,
  } = forecast.current;
  const outfitWeather: TodayOutfitWeather = useMemo(() => ({
    temperature,
    apparentTemperature,
    weatherCode,
    precipitationProbability,
  }), [apparentTemperature, precipitationProbability, temperature, weatherCode]);
  const outfitCacheKey = todayOutfitWeatherKey(outfitWeather);
  const outfitQueryKey = useMemo(() => [
    "today-outfit",
    outfitWeather.temperature,
    outfitWeather.apparentTemperature,
    outfitWeather.weatherCode,
    outfitWeather.precipitationProbability,
  ] as const, [outfitWeather]);
  const weatherReady = weatherQuery.isSuccess || weatherQuery.isError;

  useEffect(() => {
    if (!weatherReady) return;
    const cached = readTodayOutfitCache(localStorage, outfitWeather);
    if (cached) queryClient.setQueryData(outfitQueryKey, cached);
  }, [outfitCacheKey, outfitQueryKey, outfitWeather, queryClient, weatherReady]);

  const outfitQuery = useQuery({
    queryKey: outfitQueryKey,
    queryFn: async () => {
      const response = await api.getTodayOutfit(outfitWeather);
      writeTodayOutfitCache(localStorage, outfitWeather, response);
      return response;
    },
    enabled: weatherReady,
    staleTime: 0,
    retry: shouldRetryApiError,
  });

  const { data: outfit, error: outfitError, isFetchedAfterMount, isFetching } = outfitQuery;
  useEffect(() => {
    if (!locationReady || !weatherReady || !isFetchedAfterMount || isFetching || refreshRequested.current) return;
    const unavailable = outfitError instanceof ApiError
      && outfitError.status === 503 && outfitError.code === "OUTFIT_UNAVAILABLE";
    if (!unavailable && (outfitError || !outfit?.refresh_needed)) return;

    refreshRequested.current = true;
    void api.requestTodayOutfitRefresh(outfitWeather).catch(() => {
      // The API client logs the failed command. Keep the current query result visible.
    });
  }, [isFetchedAfterMount, isFetching, locationReady, outfit, outfitError, outfitWeather, weatherReady]);

  const looks = outfitQuery.data?.looks ?? [];
  const requestedLookIndex = looks.findIndex((look) => look.id === activeLookID);
  const safeLookIndex = requestedLookIndex >= 0 ? requestedLookIndex : 0;
  const activeLook = looks[safeLookIndex];
  const selectedProductID = selection && activeLook && selection.lookID === activeLook.id
    ? selection.productID
    : null;

  function selectLook(index: number) {
    setActiveLookID(looks[index]?.id ?? null);
    setSelection(null);
  }

  function revealProduct(productID: number) {
    if (!activeLook) return;
    setSelection({ lookID: activeLook.id, productID });
    const anchorID = outfitProductAnchorID(activeLook.id, productID);
    requestAnimationFrame(() => {
      const target = document.getElementById(anchorID);
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
      target?.focus({ preventScroll: true });
    });
  }

  return (
    <PageLayout className="pb-28 md:pb-28">
      <PageHeading className="mb-7" icon={<Shirt />} title="오늘의 코디" description="지금 날씨와 실제 판매 상품을 조합한 AI 코디를 확인해 보세요." />

      <WeatherPanel
        forecast={forecast}
        locationMode={locationMode}
        usingFixture={weatherQuery.isError}
        loading={weatherQuery.isFetching}
        onRetry={() => void weatherQuery.refetch()}
      />

      <div className="mt-9">
        {outfitQuery.isPending ? <OutfitLoadingState /> : null}
        {outfitQuery.isError ? (
          <ApiErrorState
            error={outfitQuery.error}
            onRetry={() => void outfitQuery.refetch()}
            retryLabel="코디 다시 불러오기"
          />
        ) : null}
        {activeLook ? (
          <>
            <EquipmentSlider
              looks={looks}
              index={safeLookIndex}
              onIndexChange={selectLook}
              onProductSelect={revealProduct}
            />
            <OutfitProductList look={activeLook} selectedProductID={selectedProductID} />
          </>
        ) : null}
      </div>
    </PageLayout>
  );
}

function OutfitLoadingState() {
  return (
    <section aria-label="오늘의 코디 불러오는 중" aria-busy="true">
      <div className="h-7 w-52 animate-pulse rounded-control bg-surface-subtle" />
      <div className="mt-4 min-h-[560px] animate-pulse rounded-3xl border border-border-subtle bg-surface-subtle" />
      <div className="mt-8 h-7 w-40 animate-pulse rounded-control bg-surface-subtle" />
      <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-7">
        {Array.from({ length: 7 }, (_, index) => <div key={index} className="aspect-[3/4] animate-pulse rounded-xl bg-surface-subtle" />)}
      </div>
    </section>
  );
}

async function fetchWeather(coordinates: { latitude: number; longitude: number }) {
  const query = new URLSearchParams({
    latitude: String(coordinates.latitude),
    longitude: String(coordinates.longitude),
  });
  const response = await fetch(`/api/weather?${query.toString()}`, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error("날씨 정보를 불러오지 못했습니다.");
  return parseWeatherForecast(await response.json());
}
