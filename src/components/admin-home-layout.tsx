"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { homeLayoutApi } from "@/lib/api/home-layout";
import { ApiError } from "@/lib/api-client";
import type { HomeScreen } from "@/lib/api/home-screen";
import { ApiErrorState } from "./api-error-state";
import { ConsoleSection } from "./console-layout";
import { HomeScreenSections } from "./home-page";
import { Button } from "./ui/button";
import { LoadingState } from "./ui/feedback";

const labels: Record<string, string> = {
  events: "이벤트",
  categories: "카테고리",
  "context-card": "홈 텍스트 카드",
  "product-carousels": "상품 캐러셀",
  "feature-card": "홈 추천 카드",
  recommendations: "추천 상품",
};

const settingsKey = ["admin-home-layout"] as const;
const sectionName = (section: string) => labels[section] ?? section;

type LayoutEdit = { sections: string[]; version: number };
type LayoutAction = { type: "save"; edit: LayoutEdit } | { type: "publish"; version: number } | { type: "restore"; version: number; id: number };

export function AdminHomeLayout({ token }: { token: string }) {
  const queryClient = useQueryClient();
  const settings = useQuery({ queryKey: settingsKey, queryFn: () => homeLayoutApi.settings(token), refetchOnWindowFocus: false });
  const [edit, setEdit] = useState<LayoutEdit>();
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState<{ key: string; screen: HomeScreen }>();
  const previewRequest = useMutation({
    mutationFn: (sections: string[]) => homeLayoutApi.preview(token, sections),
    onSuccess: (screen, sections) => setPreview({ key: JSON.stringify(sections), screen }),
  });
  const action = useMutation({
    mutationFn: (operation: LayoutAction) => {
      switch (operation.type) {
        case "save": return homeLayoutApi.saveDraft(token, operation.edit.version, operation.edit.sections);
        case "publish": return homeLayoutApi.publish(token, operation.version);
        case "restore": return homeLayoutApi.restore(token, operation.version, operation.id);
      }
    },
    onSuccess: async (_, operation) => {
      setEdit(undefined);
      setNotice({ save: "배치 초안을 저장했습니다.", publish: "홈 배치를 게시했습니다.", restore: "선택한 홈 배치를 복구했습니다." }[operation.type]);
      await queryClient.invalidateQueries({ queryKey: settingsKey });
    },
    onError: async (error) => {
      if (error instanceof ApiError && error.status === 409) await settings.refetch();
    },
  });

  const layout = settings.data;
  if (!layout) {
    return (
      <ConsoleSection className="mt-5" title="홈 화면 배치">
        {settings.isError ? <ApiErrorState error={settings.error} onRetry={() => void settings.refetch()} />
          : <LoadingState label="홈 배치를 불러오는 중입니다." />}
      </ConsoleSection>
    );
  }

  const sections = edit?.sections ?? layout.draft;
  const hidden = layout.supported_sections.filter((type) => !sections.includes(type));
  const stale = edit !== undefined && edit.version !== layout.version;
  const locked = stale || action.isPending;
  const previewScreen = preview?.key === JSON.stringify(sections) ? preview.screen : undefined;

  function change(next: string[]) {
    if (!layout) return;
    setEdit({ sections: next, version: edit?.version ?? layout.version });
    setPreview(undefined);
    previewRequest.reset();
    action.reset();
    setNotice("");
  }

  function move(index: number, direction: -1 | 1) {
    const next = [...sections];
    const target = index + direction;
    [next[index], next[target]] = [next[target], next[index]];
    change(next);
  }

  return (
    <ConsoleSection className="mt-5" title="홈 화면 배치" description="표시할 영역을 순서대로 배열하고 게시하세요. 상품 캐러셀 그룹 안의 순서는 콘텐츠 관리에서 설정합니다.">
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="min-w-0">
          <p className="mb-3 text-sm text-content-secondary">
            현재 게시 배치 {layout.published_revision_id || "기본"} · {layout.published.map(sectionName).join(" → ")}
          </p>
          <ol className="space-y-2" aria-label="표시할 홈 영역">
            {sections.map((section, index) => (
              <li key={section} className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border-subtle px-3 py-2">
                <span className="text-sm font-semibold">{sectionName(section)}</span>
                <div className="flex gap-1">
                  <Button size="sm" variant="secondary" aria-label={`${sectionName(section)} 위로`} disabled={locked || index === 0} onClick={() => move(index, -1)}>위로</Button>
                  <Button size="sm" variant="secondary" aria-label={`${sectionName(section)} 아래로`} disabled={locked || index === sections.length - 1} onClick={() => move(index, 1)}>아래로</Button>
                  <Button size="sm" variant="secondary" aria-label={`${sectionName(section)} 숨기기`} disabled={locked || sections.length === 1} onClick={() => change(sections.filter((item) => item !== section))}>숨기기</Button>
                </div>
              </li>
            ))}
          </ol>
          {hidden.length ? (
            <div className="mt-3 flex flex-wrap gap-2" aria-label="숨긴 홈 영역">
              {hidden.map((section) => <Button key={section} size="sm" variant="secondary" disabled={locked} onClick={() => change([...sections, section])}>{sectionName(section)} 표시</Button>)}
            </div>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => previewRequest.mutate(sections)} disabled={previewRequest.isPending}>미리보기</Button>
            <Button variant="secondary" onClick={() => edit && action.mutate({ type: "save", edit })} disabled={locked || !edit}>초안 저장</Button>
            <Button onClick={() => action.mutate({ type: "publish", version: layout.version })} disabled={locked || Boolean(edit) || !layout.has_draft}>게시</Button>
            {edit ? <Button variant="secondary" disabled={action.isPending} onClick={() => {
              setEdit(undefined);
              setPreview(undefined);
              action.reset();
              previewRequest.reset();
              setNotice("");
            }}>저장된 초안 불러오기</Button> : null}
          </div>
          {stale ? <p role="alert" className="mt-2 text-sm text-status-negative">다른 운영자가 배치를 변경했습니다. 저장된 초안을 다시 불러오세요.</p> : null}
          {notice ? <p role="status" className="mt-2 text-sm text-content-secondary">{notice}</p> : null}
          {action.isError && !stale ? <ApiErrorState className="mt-2" error={action.error} /> : null}
        </div>

        <section aria-label="게스트 홈 미리보기" className="min-w-0 rounded-surface border border-border-subtle p-3">
          <h4 className="text-sm font-semibold">게스트 홈 미리보기</h4>
          {previewRequest.isPending ? <LoadingState label="미리보기를 불러오는 중입니다." /> : null}
          {previewRequest.isError ? <ApiErrorState error={previewRequest.error} onRetry={() => previewRequest.mutate(sections)} /> : null}
          {previewScreen ? (
            <>
              {previewScreen.skipped.length ? (
                <p role="status" className="my-2 text-sm text-status-warning">
                  이 웹에서 표시할 수 없는 영역 {previewScreen.skipped.map(({ type }) => sectionName(type)).join(", ")}
                </p>
              ) : null}
              {previewScreen.sections.length ? (
                <div inert><HomeScreenSections sections={previewScreen.sections} /></div>
              ) : <p className="mt-2 text-sm text-content-secondary">현재 게스트에게 표시할 콘텐츠가 없습니다.</p>}
            </>
          ) : null}
        </section>
      </div>

      <h4 className="mt-6 text-sm font-semibold">게시 이력</h4>
      {layout.history.length === 0 ? <p className="mt-2 text-sm text-content-secondary">게시 이력이 없습니다.</p> : (
        <ul className="mt-2 divide-y divide-border-subtle">
          {layout.history.map((revision) => (
            <li key={revision.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div>
                <p className="text-sm font-medium">버전 {revision.id} · {new Date(revision.published_at).toLocaleString("ko-KR")}{revision.id === layout.published_revision_id ? " · 게시 중" : ""}</p>
                <p className="mt-1 text-xs text-content-secondary">{revision.sections.map(sectionName).join(" → ")}</p>
              </div>
              {revision.id !== layout.published_revision_id ? (
                <Button variant="secondary" size="sm" aria-label={`버전 ${revision.id} 복구`} disabled={locked || Boolean(edit)} onClick={() => action.mutate({ type: "restore", version: layout.version, id: revision.id })}>복구</Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </ConsoleSection>
  );
}
