import {
  EDGE_STYLES,
  SEMANTIC_GROUPS,
  resolveEdgeColor,
  type ThemeMode,
} from "../lib/theme";
import type { ConnectionKind, SemanticGroup } from "../types";

const LEGEND_EDGES: ConnectionKind[] = ["sync-api", "async-event", "batch"];
const LEGEND_GROUPS: SemanticGroup[] = ["runtime", "data-platform", "ai-external"];

interface LegendBarProps {
  theme: ThemeMode;
}

export function LegendBar({ theme }: LegendBarProps) {
  const isLight = theme === "light";

  return (
    <footer
      aria-label="아키텍처 범례"
      data-testid="architecture-legend"
      className={[
        "flex flex-wrap items-center justify-between gap-x-8 gap-y-3 rounded-[12px] px-4 py-3 text-[12px]",
        isLight ? "bg-[#F2F4F6] text-[var(--text-primary)]" : "bg-[#181B22] text-[var(--text-primary)]",
      ].join(" ")}
    >
      {/* Edge Types */}
      <div className="flex flex-wrap items-center gap-4">
        {LEGEND_EDGES.map((kind) => {
          const style = EDGE_STYLES[kind];
          const color = resolveEdgeColor(kind, theme);
          return (
            <span key={kind} className="inline-flex items-center gap-2 font-medium">
              <svg width="34" height="10" viewBox="0 0 34 10" className="shrink-0">
                <line
                  x1="1"
                  y1="5"
                  x2="26"
                  y2="5"
                  stroke={color}
                  strokeWidth="2"
                  strokeDasharray={style.dashArray}
                />
                <polygon points="25,1.5 33,5 25,8.5" fill={color} />
              </svg>
              <span>{style.label}</span>
            </span>
          );
        })}
        <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)]">
          <span>↔</span>
          <span>양방향</span>
        </span>
      </div>

      {/* Node Groups */}
      <div className="flex flex-wrap items-center gap-3">
        {LEGEND_GROUPS.map((groupId) => {
          const group = SEMANTIC_GROUPS[groupId];
          const accent = isLight ? group.lightAccent : group.darkAccent;
          return (
            <span key={groupId} className="inline-flex items-center gap-1.5 font-medium">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: accent }} />
              <span>{group.label}</span>
            </span>
          );
        })}
      </div>

      {/* Network Zone Boundary */}
      <div className="inline-flex items-center gap-2 font-medium">
        <span
          className="inline-block h-4 w-7 rounded-[4px]"
          style={{
            border: isLight ? "1.5px dashed #8B95A1" : "1.5px dashed #4A5568",
            backgroundColor: isLight ? "#FFFFFF" : "#111318",
          }}
        />
        <span>네트워크 권역</span>
      </div>
    </footer>
  );
}
