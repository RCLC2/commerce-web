import { expect, test, type Route } from "@playwright/test";

const dayStart = 1_788_091_200;
const daySeconds = 86_400;
const weatherFixture = {
  timezone: "Asia/Seoul",
  utcOffsetSeconds: 32_400,
  coordinates: { latitude: 37.57, longitude: 126.98 },
  current: {
    time: dayStart + 13 * 3_600,
    temperature: 27.4,
    apparentTemperature: 29.1,
    humidity: 64,
    weatherCode: 1,
    isDay: true,
    precipitationProbability: 10,
  },
  days: Array.from({ length: 7 }, (_, index) => ({
    time: dayStart + index * daySeconds,
    weatherCode: index === 2 ? 61 : 1,
    temperatureMax: 27 - index % 3,
    temperatureMin: 19 - index % 2,
    temperatureMean: 23 - index % 2,
    precipitationProbability: index === 2 ? 80 : 10,
    sunrise: dayStart + index * daySeconds + 6 * 3_600,
    sunset: dayStart + index * daySeconds + 19 * 3_600,
  })),
  weeklyAverageTemperature: 22.6,
};

const slotLabels = {
  head: "모자",
  accessory: "액세서리",
  outer: "아우터",
  top: "상의",
  bottom: "하의",
  bag: "가방",
  shoes: "신발",
} as const;

const outfitFixture = {
  weather_profile: "WARM",
  generated_at: "2026-09-05T02:30:00Z",
  refresh_pending: false,
  looks: Array.from({ length: 5 }, (_, lookIndex) => ({
    id: lookIndex + 1,
    image_url: "/images/fashion-placeholder.svg",
    image_disclosure: "AI 연출 이미지 · 실제 상품과 차이가 있을 수 있습니다",
    items: Object.entries(slotLabels).map(([slot, slotLabel], slotIndex) => ({
      slot,
      slot_label: slotLabel,
      product: {
        id: (lookIndex + 1) * 100 + slotIndex + 1,
        market_id: 10,
        category_id: 20,
        name: `${slotLabel} 실제 상품 ${lookIndex + 1}`,
        description: "실제 판매 중인 상품",
        base_price: 50_000 + slotIndex,
        discount_price: 45_000 + slotIndex,
        shipping_type: "NORMAL",
        popularity_score: 1,
        status: "SELLING",
        image_url: "/images/fashion-placeholder.svg",
        in_stock: true,
        market: { id: 10, name: "실제 마켓" },
        tag_chips: [],
      },
    })),
  })),
};

test.describe("today outfit", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "geolocation", {
        configurable: true,
        value: {
          getCurrentPosition: (success: PositionCallback) => success({
            coords: {
              latitude: 37.5665,
              longitude: 126.978,
              accuracy: 10,
              altitude: null,
              altitudeAccuracy: null,
              heading: null,
              speed: null,
              toJSON: () => ({}),
            },
            timestamp: Date.now(),
            toJSON: () => ({}),
          }),
        },
      });
    });
    await page.route("**/api/weather?**", (route) => route.fulfill({ status: 200, json: weatherFixture }));
    await page.route("**/api/v1/outfits/today?**", (route) => route.fulfill({ status: 200, json: outfitFixture }));
    await page.route("**/api/v1/categories", (route) => route.fulfill({ status: 200, json: [] }));
  });

  test("shows real products, navigates looks, and connects callouts to the product list", async ({ page }) => {
    test.slow();
    await page.goto("/today-outfit");

    await expect(page.getByRole("heading", { name: "오늘의 코디", exact: true })).toBeVisible();
    await expect(page.getByRole("region", { name: "오늘의 코디 5개" })).toBeVisible();
    await expect(page.getByText("주간 평균", { exact: false })).toContainText("23°");
    await expect(page.getByText("01 / 05", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "다음 코디", exact: true }).click();
    await expect(page.getByText("02 / 05", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "5번째 코디 보기", exact: true }).click();
    await expect(page.getByText("05 / 05", { exact: true })).toBeVisible();

    await expect(page.getByRole("heading", { name: "이 코디의 실제 상품" })).toBeVisible();
    await expect(page.getByRole("button", { name: /신발 실제 상품 5, 상품 목록에서 보기/ })).toBeVisible();
    await page.getByRole("button", { name: /신발 실제 상품 5, 상품 목록에서 보기/ }).click();
    await expect(page.locator('[data-selected="true"]')).toContainText("신발 실제 상품 5");
    await expect(page.getByRole("button", { name: /남성 코디|여성 코디|다른 코디/ })).toHaveCount(0);

    const slider = page.getByRole("region", { name: "오늘의 코디 5개" });
    await slider.dispatchEvent("pointerdown", { clientX: 300 });
    await slider.dispatchEvent("pointerup", { clientX: 100 });
    await expect(page.getByText("01 / 05", { exact: true })).toBeVisible();
  });

  test("keeps mobile product cards opaque and clickable over a late-loading outfit image", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const [look] = outfitFixture.looks;
    await page.route("**/api/v1/outfits/today?**", (route) => route.fulfill({
      json: { ...outfitFixture, looks: [{ ...look, image_url: "/late-outfit.svg" }] },
    }));
    const pendingImage = Promise.withResolvers<Route>();
    await page.route("**/late-outfit.svg", (route) => pendingImage.resolve(route));
    await page.goto("/today-outfit", { waitUntil: "domcontentloaded" });

    const slider = page.getByRole("region", { name: "오늘의 코디 1개" });
    const card = slider.getByRole("button", { name: /아우터 실제 상품 1, 상품 목록에서 보기/ });
    await card.scrollIntoViewIfNeeded();
    const imageRoute = await pendingImage.promise;
    const surface = await slider.getByRole("article").evaluate((article) => getComputedStyle(article).backgroundColor);
    await expect(card).toHaveCSS("background-color", surface);
    await card.click({ trial: true });
    await page.mouse.move(0, 0);

    await imageRoute.fulfill({ path: "public/images/fashion-placeholder.svg" });
    const image = slider.getByRole("img", { name: "오늘의 AI 코디 연출 이미지" });
    await expect(image).toHaveCSS("opacity", "1");
    await expect(image).toHaveAccessibleDescription(look.image_disclosure);
    const stageBottom = await slider.getByTestId("outfit-image-stage").evaluate((stage) => stage.getBoundingClientRect().bottom);
    const labelTop = await slider.getByText(look.image_disclosure).evaluate((label) => label.getBoundingClientRect().top);
    expect(labelTop).toBeGreaterThanOrEqual(stageBottom);
    await expect(card).toHaveCSS("background-color", surface);
    await card.click();
    await expect(page.locator('[data-selected="true"]')).toContainText("아우터 실제 상품 1");
  });

  test("keeps product text above the illustration during and after a mobile swipe", async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 852 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/today-outfit");
    const slider = page.getByRole("region", { name: "오늘의 코디 5개" });
    await slider.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const transition = await slider.evaluateHandle(async (el) => {
      el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch", clientX: 300 }));
      el.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerType: "touch", clientX: 100 }));
      await new Promise(requestAnimationFrame);
      const slide = el.getAnimations({ subtree: true }).find(
        (animation) => animation instanceof CSSTransition && animation.transitionProperty === "transform",
      );
      if (!slide?.effect) throw new Error("Expected a slide transition");
      slide.pause();
      slide.currentTime = Number(slide.effect.getTiming().duration) / 2;
      return slide;
    });

    const image = slider.getByRole("img", { name: "오늘의 AI 코디 연출 이미지" });
    await expect(image).toHaveCSS("opacity", "1");
    const name = slider.getByText("아우터 실제 상품 2", { exact: true });
    // A pointer-transparent illustration can hide the text even when hit testing succeeds.
    async function checkText() {
      const visible = await name.screenshot();
      const foreground = await name.screenshot({ style: '[data-testid="outfit-image-stage"] > :not(button) { visibility: hidden !important; }' });
      expect(visible.equals(foreground), "The illustration must not obscure the product name").toBe(true);
    }
    await checkText();
    await transition.evaluate(async (slide) => {
      slide.play();
      await slide.finished;
    });
    await checkText();
  });

  test("keeps the five-item bottom navigation visible on desktop", async ({ page }) => {
    await page.goto("/today-outfit");

    const navigation = page.getByRole("navigation", { name: "하단 주요 메뉴" });
    await expect(navigation).toBeVisible();
    for (const label of ["카테고리", "오늘의 코디", "홈", "좋아요", "마이페이지"]) {
      await expect(navigation.getByRole("link", { name: label, exact: true })).toBeVisible();
    }
  });

  for (const initialPool of ["fallback", "empty"] as const) {
    test(`requests one refresh for the ${initialPool} pool and can load the published pool`, async ({ page }) => {
      let requestedRefreshes = 0;
      let published = false;
      await page.route("**/api/v1/outfits/refresh?**", async (route) => {
        requestedRefreshes++;
        await route.fulfill({ status: 202, json: { weather_profile: "WARM", refresh_pending: true } });
      });
      await page.route("**/api/v1/outfits/today?**", (route) => {
        if (published) return route.fulfill({ status: 200, json: outfitFixture });
        if (initialPool === "fallback") {
          return route.fulfill({ status: 200, json: { ...outfitFixture, refresh_needed: true, looks: outfitFixture.looks.slice(0, 1) } });
        }
        return route.fulfill({
          status: 503,
          json: {
            success: false,
            error: { code: "OUTFIT_UNAVAILABLE", message: "현재 판매 가능한 오늘의 코디가 없습니다", request_id: "outfit-test" },
          },
        });
      });

      const refresh = page.waitForRequest((request) => new URL(request.url()).pathname === "/api/v1/outfits/refresh");
      await page.goto("/today-outfit");
      const command = await refresh;
      expect(command.method()).toBe("POST");
      expect(Object.fromEntries(new URL(command.url()).searchParams)).toEqual({
        temperature: "27.4",
        apparent_temperature: "29.1",
        weather_code: "1",
        precipitation_probability: "10",
      });

      if (initialPool === "fallback") {
        await expect(page.getByRole("region", { name: "오늘의 코디 1개" })).toBeVisible();
        // Focusing the page re-runs the stale read while the refresh is pending.
        const refetch = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/v1/outfits/today");
        await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
        await refetch;
        published = true;
        await expect.poll(async () => {
          await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
          return page.getByRole("region", { name: "오늘의 코디 5개" }).isVisible();
        }).toBe(true);
      } else {
        await page.getByRole("button", { name: "코디 다시 불러오기" }).click();
        await expect(page.getByRole("button", { name: "코디 다시 불러오기" })).toBeVisible();
        published = true;
        await page.getByRole("button", { name: "코디 다시 불러오기" }).click();
      }
      await expect(page.getByRole("region", { name: "오늘의 코디 5개" })).toBeVisible();
      expect(requestedRefreshes).toBe(1);
    });
  }
});
