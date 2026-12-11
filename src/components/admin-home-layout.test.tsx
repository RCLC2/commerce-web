import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { homeLayoutApi } from "@/lib/api/home-layout";
import { homeScreenSchema } from "@/lib/api/home-screen";
import { AdminHomeLayout } from "./admin-home-layout";

afterEach(cleanup);

it("previews the edited order, saves it separately, then publishes or restores a version", async () => {
  const initial = ["events", "categories", "recommendations"];
  const next = ["recommendations", "events"];
  const history = [{ id: 3, sections: initial, actor_id: 12, published_at: "2026-12-11T00:00:00Z" }];
  const state: Awaited<ReturnType<typeof homeLayoutApi.settings>> = {
    version: 5, supported_sections: initial, draft: initial, has_draft: false,
    published: initial, published_revision_id: 3, history,
  };
  vi.spyOn(homeLayoutApi, "settings").mockImplementation(async () => ({ ...state }));
  const preview = vi.spyOn(homeLayoutApi, "preview").mockResolvedValue(homeScreenSchema.parse({
    sections: [
      { id: "recommendations", type: "recommendations", title: "추천 미리보기", description: "", page: { products: [] } },
      { type: "future-block" },
    ],
  }));
  const draft = vi.spyOn(homeLayoutApi, "saveDraft").mockImplementation(async (_, version, sections) => {
    state.version = version + 1;
    state.draft = sections;
    state.has_draft = true;
  });
  const publish = vi.spyOn(homeLayoutApi, "publish").mockImplementation(async (_, version) => {
    state.version = version + 1;
    state.published = state.draft;
    state.published_revision_id = 4;
    state.has_draft = false;
  });
  const restore = vi.spyOn(homeLayoutApi, "restore").mockImplementation(async (_, version) => {
    state.version = version + 1;
    state.published = initial;
    state.draft = initial;
    state.published_revision_id = 5;
  });

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={queryClient}><AdminHomeLayout token="admin-token" /></QueryClientProvider>);

  await screen.findByRole("list", { name: "표시할 홈 영역" });
  expect(screen.getByRole("button", { name: "게시" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "카테고리 숨기기" }));
  fireEvent.click(screen.getByRole("button", { name: "추천 상품 위로" }));
  fireEvent.click(screen.getByRole("button", { name: "미리보기" }));
  await screen.findByText("추천 미리보기");
  expect(screen.getByText("이 웹에서 표시할 수 없는 영역 future-block")).toBeVisible();
  expect(preview).toHaveBeenCalledWith("admin-token", next);
  expect(publish).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "초안 저장" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "게시" })).toBeEnabled());
  expect(draft).toHaveBeenCalledWith("admin-token", 5, next);
  expect(state.published).toEqual(initial);

  fireEvent.click(screen.getByRole("button", { name: "게시" }));
  await screen.findByText("홈 배치를 게시했습니다.");
  expect(publish).toHaveBeenCalledWith("admin-token", 6);
  const restoreButton = await screen.findByRole("button", { name: "버전 3 복구" });
  await waitFor(() => expect(restoreButton).toBeEnabled());
  fireEvent.click(restoreButton);
  await screen.findByText("선택한 홈 배치를 복구했습니다.");
  expect(restore).toHaveBeenCalledWith("admin-token", 7, 3);
});
