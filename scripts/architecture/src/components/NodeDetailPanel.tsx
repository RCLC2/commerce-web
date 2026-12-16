import { resolveCategoryTheme, resolveEdgeColor, type ThemeMode } from "../lib/theme";
import type { ArchEdge, ArchNode, NetworkZone } from "../types";
import { CategoryIcon } from "./CategoryIcon";

interface NodeDetailPanelProps {
  node: ArchNode | null;
  zone: NetworkZone | null;
  edges: ArchEdge[];
  nodes: ArchNode[];
  theme: ThemeMode;
  onSelectNode: (nodeId: string) => void;
  onClose: () => void;
}

export function NodeDetailPanel({
  node,
  zone,
  edges,
  nodes,
  theme,
  onSelectNode,
  onClose,
}: NodeDetailPanelProps) {
  if (!node) return null;

  const isLight = theme === "light";
  const cat = resolveCategoryTheme(node.category, theme);
  const nodeById = new Map(nodes.map((item) => [item.id, item]));
  const relatedEdges = edges.filter((edge) => edge.from === node.id || edge.to === node.id);

  return (
    <aside
      key={node.id}
      role="dialog"
      aria-label={`${node.name} 상세 정보`}
      data-testid="node-detail-panel"
      className={[
        "arch-drawer-in fixed bottom-6 right-6 z-40 max-h-[calc(100vh-3rem)] w-[min(420px,calc(100vw-3rem))] overflow-y-auto rounded-[16px] border p-6",
        isLight
          ? "border-[#E5E8EB] bg-white text-[#191F28]"
          : "border-[#2E3544] bg-[#181B22] text-[#F4F5F7]",
      ].join(" ")}
      style={{ boxShadow: "var(--shadow-modal)" }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px]"
              style={{ backgroundColor: cat.badgeBg }}
            >
              <CategoryIcon category={node.category} color={cat.accent} />
            </span>
            <h2 className="text-[18px] font-bold tracking-[-0.02em] text-[var(--text-primary)]">
              {node.name}
            </h2>
            <span
              className="rounded-[8px] px-2 py-0.5 text-[12px] font-bold"
              style={{ backgroundColor: cat.badgeBg, color: cat.badgeText }}
            >
              {node.badge}
            </span>
          </div>
          {zone ? (
            <p className="mt-2 text-[12px] font-medium text-[var(--text-tertiary)]">
              네트워크 권역 ·{" "}
              <span className="font-bold text-[var(--text-secondary)]">{zone.label}</span>
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="상세 보기 닫기"
          className={[
            "shrink-0 whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[12px] font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF]",
            isLight
              ? "bg-[#F2F4F6] text-[#191F28] hover:bg-[#E5E8EB]"
              : "bg-[#222630] text-[#F4F5F7] hover:bg-[#2C313E]",
          ].join(" ")}
        >
          닫기
        </button>
      </div>

      <div
        className={[
          "mt-4 space-y-5 border-t pt-4",
          isLight ? "border-[#E5E8EB]" : "border-[#282E39]",
        ].join(" ")}
      >
        <div>
          <h3 className="text-[12px] font-bold text-[var(--text-tertiary)]">역할</h3>
          <p className="mt-1.5 text-[14px] font-medium leading-[1.6] text-[var(--text-primary)]">
            {node.detail.role}
          </p>
        </div>

        <div>
          <h3 className="text-[12px] font-bold text-[var(--text-tertiary)]">주요 처리 내용</h3>
          <ul className="mt-2 space-y-2.5 text-[14px] font-medium leading-[1.55] text-[var(--text-secondary)]">
            {node.detail.responsibilities.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0066FF]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {relatedEdges.length > 0 ? (
          <div
            className={[
              "border-t pt-4",
              isLight ? "border-[#E5E8EB]" : "border-[#282E39]",
            ].join(" ")}
          >
            <h3 className="text-[12px] font-bold text-[var(--text-tertiary)]">
              연결된 구성 요소 ({relatedEdges.length})
            </h3>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {relatedEdges.map((edge) => {
                const isOutgoing = edge.from === node.id;
                const peerId = isOutgoing ? edge.to : edge.from;
                const peer = nodeById.get(peerId);
                if (!peer) return null;
                const edgeColor = resolveEdgeColor(edge.kind, theme);
                const arrow = edge.direction === "bidirectional" ? "↔" : isOutgoing ? "→" : "←";
                return (
                  <button
                    key={edge.id}
                    type="button"
                    onClick={() => onSelectNode(peer.id)}
                    className={[
                      "inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-[12px] font-medium transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF]",
                      isLight
                        ? "bg-[#F2F4F6] text-[#191F28] hover:bg-[#EBF3FF] hover:text-[#004EC4]"
                        : "bg-[#222630] text-[#F4F5F7] hover:bg-[#162642] hover:text-[#93C5FD]",
                    ].join(" ")}
                  >
                    <span className="font-bold" style={{ color: edgeColor }}>
                      {arrow}
                    </span>
                    <span className="font-bold">{peer.name}</span>
                    <span className="text-[12px] text-[var(--text-tertiary)]">
                      {edge.protocol}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
