import type { ConnectionKind, NodeCategory, SemanticGroup } from "../types";

export type ThemeMode = "light" | "dark";

export interface GroupStyle {
  id: SemanticGroup;
  label: string;
  description: string;
  lightAccent: string;
  darkAccent: string;
  lightTint: string;
  darkTint: string;
  lightBadgeText: string;
  darkBadgeText: string;
}

/**
 * Disciplined 3-group semantic system (Refactoring UI & Toss restraint):
 * - Runtime / App / Gateway / Worker -> Primary Toss Blue (#0066FF / #0050CC on tint >= 6:1)
 * - Data / Search / Cache / Storage / Messaging / ML -> Cool Slate (#333D4B / #B8C0CC)
 * - AI / LLM Observability / External SaaS -> Deep Teal (#0F766E / #2DD4BF)
 */
export const SEMANTIC_GROUPS: Record<SemanticGroup, GroupStyle> = {
  runtime: {
    id: "runtime",
    label: "애플리케이션 · 워커",
    description: "웹, API, 진입 경계, 비동기 워커·CDC",
    lightAccent: "#0066FF",
    darkAccent: "#4D94FF",
    lightTint: "#EBF3FF",
    darkTint: "#162642",
    lightBadgeText: "#004EC4",
    darkBadgeText: "#93C5FD",
  },
  "data-platform": {
    id: "data-platform",
    label: "데이터 · 플랫폼",
    description: "DB, 검색, 캐시, 스토리지, 브로커, ML",
    lightAccent: "#333D4B",
    darkAccent: "#CBD5E1",
    lightTint: "#F2F4F6",
    darkTint: "#252932",
    lightBadgeText: "#333D4B",
    darkBadgeText: "#E2E8F0",
  },
  "ai-external": {
    id: "ai-external",
    label: "AI · 관측 · 외부 연동",
    description: "로컬 GPU 추론, Langfuse, 결제·알림",
    lightAccent: "#0F766E",
    darkAccent: "#2DD4BF",
    lightTint: "#E6F7F5",
    darkTint: "#123232",
    lightBadgeText: "#0D5C56",
    darkBadgeText: "#7CEEE0",
  },
};

export function getSemanticGroup(category: NodeCategory): SemanticGroup {
  switch (category) {
    case "app":
    case "gateway":
    case "worker":
      return "runtime";
    case "database":
    case "search":
    case "cache":
    case "storage":
    case "messaging":
    case "batch":
      return "data-platform";
    case "ai":
    case "external":
      return "ai-external";
  }
}

export function resolveCategoryTheme(category: NodeCategory, mode: ThemeMode) {
  const group = SEMANTIC_GROUPS[getSemanticGroup(category)];
  if (mode === "light") {
    return {
      groupId: group.id,
      label: group.label,
      accent: group.lightAccent,
      badgeBg: group.lightTint,
      badgeText: group.lightBadgeText,
    };
  }
  return {
    groupId: group.id,
    label: group.label,
    accent: group.darkAccent,
    badgeBg: group.darkTint,
    badgeText: group.darkBadgeText,
  };
}

export interface EdgeStyle {
  label: string;
  description: string;
  lightColor: string;
  darkColor: string;
  dashArray?: string;
  markerId: string;
  markerStartId: string;
}

/**
 * WCAG-verified connector colors:
 * - sync-api: Toss Blue (#005AE0 light, #4D94FF dark) — solid
 * - async-event: Deep Green (#007A29 light >= 5.3:1, #34D399 dark) — dashed
 * - batch: Deep Violet (#5B35D5 light >= 6.8:1, #A78BFA dark) — dash-dot
 */
export const EDGE_STYLES: Record<ConnectionKind, EdgeStyle> = {
  "sync-api": {
    label: "동기 API · 조회",
    description: "실시간 HTTPS·REST·gRPC·SQL 요청과 응답",
    lightColor: "#005AE0",
    darkColor: "#4D94FF",
    dashArray: undefined,
    markerId: "arrow-sync",
    markerStartId: "arrow-sync-start",
  },
  "async-event": {
    label: "비동기 이벤트 · 스트림",
    description: "Cursus 토픽, Binlog CDC, OTLP, 큐 소비",
    lightColor: "#007A29",
    darkColor: "#34D399",
    dashArray: "6 4",
    markerId: "arrow-async",
    markerStartId: "arrow-async-start",
  },
  batch: {
    label: "배치 · 워크플로",
    description: "Temporal 스케줄, KFP 주간 학습, OLAP 적재",
    lightColor: "#5B35D5",
    darkColor: "#A78BFA",
    dashArray: "9 4 2 4",
    markerId: "arrow-batch",
    markerStartId: "arrow-batch-start",
  },
};

export function resolveEdgeColor(kind: ConnectionKind, mode: ThemeMode): string {
  return mode === "light" ? EDGE_STYLES[kind].lightColor : EDGE_STYLES[kind].darkColor;
}
