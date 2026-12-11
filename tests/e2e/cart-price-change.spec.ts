import { expect, test } from "@playwright/test";

const carts = [
  {
    ID: 1,
    MemberID: 7,
    ProductID: 101,
    OptionID: 1001,
    Quantity: 1,
    PriceAtAdded: 89_000,
    CurrentPrice: 99_000,
    PriceChangeAmount: 10_000,
    PriceChangeRate: 11,
  },
  {
    ID: 2,
    MemberID: 7,
    ProductID: 102,
    OptionID: 1002,
    Quantity: 1,
    PriceAtAdded: 59_000,
    CurrentPrice: 53_100,
    PriceChangeAmount: -5_900,
    PriceChangeRate: -10,
  },
];

const products = {
  "101": {
    product: {
      id: 101,
      market_id: 11,
      category_id: 1,
      name: "소프트 울 크롭 재킷",
      description: "가볍고 포근한 울 혼방 재킷",
      base_price: 99_000,
      discount_price: 0,
      coupon_lowest_price: 0,
      shipping_type: "NORMAL",
      popularity_score: 92,
      status: "SELLING",
      market_name: "모먼트 스튜디오",
      in_stock: true,
      options: [
        {
          id: 1001,
          product_id: 101,
          option_name: "색상/사이즈",
          option_value: "크림 / FREE",
          additional_price: 0,
          quantity: 20,
          reserved_quantity: 2,
          is_active: true,
        },
      ],
    },
    lowest_price: 99_000,
    delivery_type: "NORMAL",
  },
  "102": {
    product: {
      id: 102,
      market_id: 12,
      category_id: 1,
      name: "에센셜 스트레이트 데님",
      description: "매일 입기 좋은 스트레이트 데님",
      base_price: 59_000,
      discount_price: 53_100,
      coupon_lowest_price: 0,
      shipping_type: "NORMAL",
      popularity_score: 78,
      status: "SELLING",
      market_name: "데일리 아카이브",
      in_stock: true,
      options: [
        {
          id: 1002,
          product_id: 102,
          option_name: "색상/사이즈",
          option_value: "딥블루 / M",
          additional_price: 0,
          quantity: 15,
          reserved_quantity: 1,
          is_active: true,
        },
      ],
    },
    lowest_price: 53_100,
    delivery_type: "NORMAL",
  },
};

test("cart shows price increases, decreases, and the net change", async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem("commerce.accessToken", "ci-member-token");
    window.localStorage.setItem("commerce.memberID", "7");
    window.localStorage.setItem("commerce.role", "MEMBER");
  });

  await page.route("**/api/v1/**", async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === "/api/v1/cart") {
      await route.fulfill({ status: 200, json: carts });
      return;
    }
    if (pathname === "/api/v1/categories") {
      await route.fulfill({ status: 200, json: [] });
      return;
    }
    if (pathname === "/api/v1/me") {
      await route.fulfill({
        status: 200,
        json: {
          id: 7,
          email: "member@commerce.test",
          role: "MEMBER",
          status: "ACTIVE",
          point_balance: 0,
        },
      });
      return;
    }
    if (pathname === "/api/v1/me/notifications/unread-count") {
      await route.fulfill({ status: 200, json: { unread_count: 2 } });
      return;
    }
    const productMatch = pathname.match(/^\/api\/v1\/products\/(\d+)$/);
    if (productMatch) {
      const product = products[productMatch[1] as keyof typeof products];
      await route.fulfill(product ? { status: 200, json: product } : { status: 404, json: {} });
      return;
    }
    await route.fulfill({ status: 404, json: { message: "not mocked" } });
  });

  await page.goto("/cart");
  await expect(page.getByRole("heading", { name: "장바구니", exact: true })).toBeVisible();
  await expect(page.getByText("담은 뒤 10,000원 올랐어요", { exact: true })).toBeVisible();
  await expect(page.getByText("담은 뒤 5,900원 내렸어요", { exact: true })).toBeVisible();
  await expect(page.getByText("담을 때보다", { exact: true })).toBeVisible();
  await expect(page.getByText("+4,100원", { exact: true })).toBeVisible();
});
