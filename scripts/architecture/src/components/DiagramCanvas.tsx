import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { routeEdge } from "../lib/edge-routing";
import type { HighlightState } from "../lib/filter";
import {
  EDGE_STYLES,
  resolveCategoryTheme,
  resolveEdgeColor,
  type ThemeMode,
} from "../lib/theme";
import type { ArchitectureSpec, DomainId } from "../types";
import { CategoryIcon } from "./CategoryIcon";

interface DiagramCanvasProps {
  spec: ArchitectureSpec;
  selectedDomain: DomainId;
  selectedNodeId: string | null;
  highlight: HighlightState;
  theme: ThemeMode;
  onSelectNode: (nodeId: string | null) => void;
}

const MIN_SCALE = 0.55;
const MAX_SCALE = 1.5;

interface PlacedLabel {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  protocol: string;
  payload: string;
  showPayload: boolean;
  color: string;
  isHovered: boolean;
}

function resolveNonOverlappingLabels(
  candidates: PlacedLabel[],
  canvasWidth: number,
  canvasHeight: number,
): PlacedLabel[] {
  const placed: PlacedLabel[] = [];
  const padX = 8;
  const padY = 6;

  for (const item of candidates) {
    const x = Math.max(
      item.width / 2 + padX,
      Math.min(canvasWidth - item.width / 2 - padX, item.x),
    );
    let y = Math.max(item.height / 2 + padY, Math.min(canvasHeight - item.height / 2 - padY, item.y));

    for (let attempt = 0; attempt < 8; attempt += 1) {
      const conflict = placed.find(
        (other) =>
          Math.abs(x - other.x) < (item.width + other.width) / 2 + 6 &&
          Math.abs(y - other.y) < (item.height + other.height) / 2 + 4,
      );
      if (!conflict) break;
      const shift = (attempt % 2 === 0 ? 1 : -1) * Math.ceil((attempt + 1) / 2) * (item.height + 6);
      y = Math.max(
        item.height / 2 + padY,
        Math.min(canvasHeight - item.height / 2 - padY, item.y + shift),
      );
    }

    placed.push({ ...item, x, y });
  }

  return placed;
}

export function DiagramCanvas({
  spec,
  selectedDomain,
  selectedNodeId,
  highlight,
  theme,
  onSelectNode,
}: DiagramCanvasProps) {
  const isLight = theme === "light";
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [animateFlow, setAnimateFlow] = useState(true);

  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragOriginRef = useRef<{
    clientX: number;
    clientY: number;
    panX: number;
    panY: number;
  } | null>(null);
  const didDragRef = useRef(false);

  const nodeMap = useMemo(
    () => new Map(spec.nodes.map((node) => [node.id, node])),
    [spec.nodes],
  );

  const routedEdges = useMemo(
    () =>
      spec.edges.map((edge) => ({
        edge,
        routed: routeEdge(edge, nodeMap),
      })),
    [spec.edges, nodeMap],
  );

  const fitToViewport = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const vw = el.clientWidth;
    if (vw <= 0) return;
    const fitted = Math.max(MIN_SCALE, Math.min(1, (vw - 24) / spec.canvas.width));
    const offsetX = Math.max(12, (vw - spec.canvas.width * fitted) / 2);
    setScale(Number(fitted.toFixed(3)));
    setPan({ x: offsetX, y: 12 });
  }, [spec.canvas.width]);

  useEffect(() => {
    fitToViewport();
    const onResize = () => fitToViewport();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [fitToViewport]);

  const focusNodeId = hoveredNodeId ?? selectedNodeId;
  const hoveredEdge = useMemo(
    () => (hoveredEdgeId ? spec.edges.find((e) => e.id === hoveredEdgeId) ?? null : null),
    [hoveredEdgeId, spec.edges],
  );

  const focusNeighborIds = useMemo(() => {
    if (!focusNodeId) return null;
    const neighbors = new Set<string>([focusNodeId]);
    for (const edge of spec.edges) {
      if (selectedDomain !== "all" && !highlight.activeEdgeIds.has(edge.id)) continue;
      if (edge.from === focusNodeId) neighbors.add(edge.to);
      if (edge.to === focusNodeId) neighbors.add(edge.from);
    }
    return neighbors;
  }, [focusNodeId, spec.edges, selectedDomain, highlight.activeEdgeIds]);

  const adjustZoom = (delta: number) => {
    setScale((prev) => {
      const next = Math.max(MIN_SCALE, Math.min(MAX_SCALE, Number((prev + delta).toFixed(2))));
      const el = viewportRef.current;
      if (el) {
        const vw = el.clientWidth;
        const centeredX = (vw - spec.canvas.width * next) / 2;
        if (spec.canvas.width * next <= vw) {
          setPan({ x: Math.max(12, centeredX), y: 12 });
        }
      }
      return next;
    });
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("button")) return;
    dragOriginRef.current = {
      clientX: event.clientX,
      clientY: event.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    didDragRef.current = false;
    setIsDragging(true);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const origin = dragOriginRef.current;
    if (!origin) return;
    const dx = event.clientX - origin.clientX;
    const dy = event.clientY - origin.clientY;
    if (Math.hypot(dx, dy) > 4) {
      didDragRef.current = true;
    }
    setPan({ x: origin.panX + dx, y: origin.panY + dy });
  };

  const handlePointerUp = () => {
    dragOriginRef.current = null;
    setIsDragging(false);
  };

  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    adjustZoom(event.deltaY < 0 ? 0.1 : -0.1);
  };

  const visibleLabels = useMemo(() => {
    const denseDomain = selectedDomain !== "all" && highlight.activeEdgeIds.size > 8 && !focusNodeId;
    const raw: PlacedLabel[] = [];

    for (const { edge, routed } of routedEdges) {
      const isDomainActive = highlight.activeEdgeIds.has(edge.id);
      const isHovered = hoveredEdgeId === edge.id;
      const isConnectedToFocus =
        focusNodeId !== null && (edge.from === focusNodeId || edge.to === focusNodeId);

      const show =
        isHovered ||
        (isConnectedToFocus && (selectedDomain === "all" || isDomainActive)) ||
        (selectedDomain !== "all" && isDomainActive && !focusNodeId);

      if (!show) continue;

      const showPayload = isHovered || isConnectedToFocus || !denseDomain;
      const textLen = showPayload
        ? edge.protocol.length + edge.payload.length + 3
        : edge.protocol.length;
      const approxWidth = Math.max(58, textLen * 7.2 + 16);

      raw.push({
        id: edge.id,
        x: routed.labelPoint.x,
        y: routed.labelPoint.y,
        width: approxWidth,
        height: 24,
        protocol: edge.protocol,
        payload: edge.payload,
        showPayload,
        color: resolveEdgeColor(edge.kind, theme),
        isHovered,
      });
    }

    return resolveNonOverlappingLabels(raw, spec.canvas.width, spec.canvas.height);
  }, [
    routedEdges,
    selectedDomain,
    highlight.activeEdgeIds,
    hoveredEdgeId,
    focusNodeId,
    theme,
    spec.canvas.width,
    spec.canvas.height,
  ]);

  const viewportHeight = Math.max(600, Math.round(spec.canvas.height * scale + 28));

  return (
    <div
      className={[
        "overflow-hidden rounded-[16px]",
        isLight ? "bg-[#F9FAFB]" : "bg-[#14171D]",
      ].join(" ")}
      style={{ boxShadow: "var(--shadow-card)" }}
    >
      {/* Minimal Canvas Controls Bar */}
      <div
        data-testid="canvas-controls"
        className={[
          "flex items-center justify-end gap-2 border-b px-3 py-2 text-[12px]",
          isLight ? "border-[#E5E8EB] bg-white" : "border-[#282E39] bg-[#181B22]",
        ].join(" ")}
      >
        <div className="flex items-center gap-2">
          <div
            className={[
              "inline-flex items-center gap-1 rounded-[8px] p-1",
              isLight ? "bg-[#F2F4F6]" : "bg-[#222630]",
            ].join(" ")}
          >
            <button
              type="button"
              onClick={() => adjustZoom(-0.1)}
              aria-label="축소"
              className="rounded-[8px] px-2 py-1 font-bold text-[var(--text-primary)] transition hover:bg-black/5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF]"
            >
              −
            </button>
            <span className="min-w-[44px] text-center font-mono text-[12px] font-bold text-[var(--text-primary)]">
              {Math.round(scale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => adjustZoom(0.1)}
              aria-label="확대"
              className="rounded-[8px] px-2 py-1 font-bold text-[var(--text-primary)] transition hover:bg-black/5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF]"
            >
              +
            </button>
          </div>

          <button
            type="button"
            onClick={fitToViewport}
            className={[
              "rounded-[8px] px-3 py-1.5 text-[12px] font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF]",
              isLight
                ? "bg-[#F2F4F6] text-[#191F28] hover:bg-[#E5E8EB]"
                : "bg-[#222630] text-[#F4F5F7] hover:bg-[#2C313E]",
            ].join(" ")}
          >
            화면 맞춤
          </button>

          <button
            type="button"
            onClick={() => setAnimateFlow((prev) => !prev)}
            aria-pressed={animateFlow}
            className={[
              "rounded-[8px] px-3 py-1.5 text-[12px] font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF]",
              animateFlow
                ? isLight
                  ? "bg-[#EBF3FF] text-[#004EC4]"
                  : "bg-[#162642] text-[#93C5FD]"
                : isLight
                  ? "bg-[#F2F4F6] text-[#4E5968]"
                  : "bg-[#222630] text-[#B8C0CC]",
            ].join(" ")}
          >
            흐름 {animateFlow ? "ON" : "OFF"}
          </button>
        </div>
      </div>

      {/* Interactive Pan/Zoom Stage */}
      <div
        ref={viewportRef}
        data-testid="diagram-viewport"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onWheel={handleWheel}
        onClick={() => {
          if (!didDragRef.current) onSelectNode(null);
        }}
        className={[
          "relative w-full overflow-hidden",
          isDragging ? "cursor-grabbing" : "cursor-grab",
        ].join(" ")}
        style={{ height: `${viewportHeight}px` }}
      >
        <div
          className="relative origin-top-left select-none"
          style={{
            width: `${spec.canvas.width}px`,
            height: `${spec.canvas.height}px`,
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale})`,
            transition: isDragging ? "none" : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          {/* Layer 1: Calm Dashed Network Zones (distinct from orthogonal solid/dashed flow arrows) */}
          {spec.zones.map((zone) => {
            const isZoneActive = highlight.activeZoneIds.has(zone.id);
            return (
              <section
                key={zone.id}
                data-testid={`zone-${zone.id}`}
                data-state={isZoneActive ? "active" : "dimmed"}
                aria-label={`네트워크 권역 ${zone.label}`}
                className="pointer-events-none absolute rounded-[16px] transition-opacity duration-200"
                style={{
                  left: `${zone.x}px`,
                  top: `${zone.y}px`,
                  width: `${zone.width}px`,
                  height: `${zone.height}px`,
                  border: isLight
                    ? "1.5px dashed #B0B8C1"
                    : "1.5px dashed #3A4252",
                  backgroundColor: isLight
                    ? "rgba(25, 31, 40, 0.025)"
                    : "rgba(244, 245, 247, 0.025)",
                  opacity: isZoneActive ? 1 : 0.32,
                }}
              >
                <div className="px-4 pt-3">
                  <div className="truncate text-[14px] font-bold tracking-[-0.01em] text-[var(--text-primary)]">
                    {zone.label}
                  </div>
                </div>
              </section>
            );
          })}

          {/* Layer 2: Orthogonal Rounded-Elbow Directional Connectors */}
          <svg
            width={spec.canvas.width}
            height={spec.canvas.height}
            viewBox={`0 0 ${spec.canvas.width} ${spec.canvas.height}`}
            className="pointer-events-none absolute inset-0"
            aria-label="서비스 간 데이터 흐름 연결선"
          >
            <defs>
              {(
                Object.entries(EDGE_STYLES) as [
                  keyof typeof EDGE_STYLES,
                  (typeof EDGE_STYLES)[keyof typeof EDGE_STYLES],
                ][]
              ).map(([kind, style]) => {
                const color = resolveEdgeColor(kind, theme);
                return (
                  <g key={kind}>
                    <marker
                      id={style.markerId}
                      viewBox="0 0 10 10"
                      refX="8.5"
                      refY="5"
                      markerWidth="6.5"
                      markerHeight="6.5"
                      orient="auto"
                    >
                      <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill={color} />
                    </marker>
                    <marker
                      id={style.markerStartId}
                      viewBox="0 0 10 10"
                      refX="1.5"
                      refY="5"
                      markerWidth="6.5"
                      markerHeight="6.5"
                      orient="auto"
                    >
                      <path d="M 10 1.2 L 1 5 L 10 8.8 z" fill={color} />
                    </marker>
                  </g>
                );
              })}
            </defs>

            {routedEdges.map(({ edge, routed }, index) => {
              const style = EDGE_STYLES[edge.kind];
              const color = resolveEdgeColor(edge.kind, theme);
              const isDomainActive = highlight.activeEdgeIds.has(edge.id);
              const isConnectedToFocus =
                focusNodeId !== null && (edge.from === focusNodeId || edge.to === focusNodeId);
              const isHovered = hoveredEdgeId === edge.id;

              const isEmphasized =
                isHovered ||
                (isConnectedToFocus && (selectedDomain === "all" || isDomainActive)) ||
                (selectedDomain !== "all" && isDomainActive && !focusNodeId);

              let opacity = 0.45;
              if (hoveredEdgeId) {
                opacity = isHovered ? 1 : isDomainActive ? 0.14 : 0.06;
              } else if (selectedDomain === "all") {
                opacity = focusNodeId ? (isConnectedToFocus ? 1 : 0.12) : 0.45;
              } else {
                opacity = isDomainActive
                  ? focusNodeId && !isConnectedToFocus
                    ? 0.2
                    : 0.96
                  : 0.1;
              }

              // Purposeful particle motion only on active domain/focused/hovered edges (no random jitter in "all" view)
              const showParticles = animateFlow && isEmphasized;
              const duration =
                edge.kind === "sync-api" ? "2.4s" : edge.kind === "async-event" ? "2.8s" : "3.6s";

              return (
                <g
                  key={edge.id}
                  data-testid={`edge-${edge.id}`}
                  data-kind={edge.kind}
                  data-state={isDomainActive ? "active" : "dimmed"}
                  style={{ opacity, transition: "opacity 200ms ease" }}
                >
                  <path
                    d={routed.path}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={16}
                    className="pointer-events-auto cursor-pointer"
                    onMouseEnter={() => setHoveredEdgeId(edge.id)}
                    onMouseLeave={() => setHoveredEdgeId(null)}
                  />
                  <path
                    id={`edge-path-${edge.id}`}
                    d={routed.path}
                    fill="none"
                    stroke={color}
                    strokeWidth={isHovered ? 2.6 : isEmphasized ? 2 : 1.4}
                    strokeDasharray={style.dashArray}
                    markerEnd={`url(#${style.markerId})`}
                    markerStart={
                      edge.direction === "bidirectional"
                        ? `url(#${style.markerStartId})`
                        : undefined
                    }
                    className={
                      animateFlow && isEmphasized && edge.kind === "async-event"
                        ? "arch-edge-flow"
                        : undefined
                    }
                  />
                  {showParticles ? (
                    <>
                      <circle r={3.2} fill={color}>
                        <animateMotion
                          dur={duration}
                          repeatCount="indefinite"
                          begin={`${((index % 6) * 0.35).toFixed(2)}s`}
                          path={routed.path}
                        />
                      </circle>
                      {edge.direction === "bidirectional" ? (
                        <circle
                          r={2.6}
                          fill={isLight ? "#FFFFFF" : "#181B22"}
                          stroke={color}
                          strokeWidth={1.6}
                        >
                          <animateMotion
                            dur={duration}
                            repeatCount="indefinite"
                            begin={`${((index % 5) * 0.4 + 0.9).toFixed(2)}s`}
                            keyPoints="1;0"
                            keyTimes="0;1"
                            calcMode="linear"
                            path={routed.path}
                          />
                        </circle>
                      ) : null}
                    </>
                  ) : null}
                </g>
              );
            })}
          </svg>

          {/* Layer 3: Raised Interactive Node Cards (Refactoring UI two-part shadows, >= 12px text) */}
          {spec.nodes.map((node) => {
            const cat = resolveCategoryTheme(node.category, theme);
            const isDomainActive = highlight.activeNodeIds.has(node.id);
            const isSelected = selectedNodeId === node.id;
            const isHovered = hoveredNodeId === node.id;
            const isEdgeEndpoint =
              hoveredEdge !== null &&
              (hoveredEdge.from === node.id || hoveredEdge.to === node.id);
            const isNeighborSpotlight =
              focusNeighborIds !== null && focusNeighborIds.has(node.id);

            let cardOpacity = isDomainActive ? 1 : 0.24;
            if (hoveredEdge) {
              cardOpacity = isEdgeEndpoint ? 1 : isDomainActive ? 0.32 : 0.16;
            } else if (focusNeighborIds && isDomainActive) {
              cardOpacity = isNeighborSpotlight ? 1 : 0.34;
            }

            const isFocus = isSelected || isHovered || isEdgeEndpoint;
            const isDomainSpot =
              isDomainActive &&
              selectedDomain !== "all" &&
              (!focusNeighborIds || isNeighborSpotlight);

            return (
              <button
                key={node.id}
                type="button"
                data-testid={`node-${node.id}`}
                data-state={isDomainActive ? "active" : "dimmed"}
                data-selected={isSelected ? "true" : "false"}
                aria-pressed={isSelected}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelectNode(isSelected ? null : node.id);
                }}
                onMouseEnter={() => setHoveredNodeId(node.id)}
                onMouseLeave={() => setHoveredNodeId(null)}
                className="wds-node-card group absolute flex flex-col justify-between rounded-[12px] p-3 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF]"
                style={{
                  left: `${node.x}px`,
                  top: `${node.y}px`,
                  width: `${node.width}px`,
                  height: `${node.height}px`,
                  backgroundColor: isLight ? "#FFFFFF" : "#1D212B",
                  border: isFocus
                    ? "2px solid var(--primary)"
                    : isDomainSpot
                      ? isLight
                        ? "1.5px solid #93C5FD"
                        : "1.5px solid #3B82F6"
                      : isLight
                        ? "1px solid #E5E8EB"
                        : "1px solid #2E3544",
                  boxShadow: isFocus ? "var(--shadow-lifted)" : "var(--shadow-card)",
                  opacity: cardOpacity,
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px]"
                      style={{ backgroundColor: cat.badgeBg }}
                    >
                      <CategoryIcon category={node.category} color={cat.accent} />
                    </span>
                    <span
                      className="truncate rounded-[8px] px-2 py-0.5 text-[12px] font-bold leading-tight"
                      style={{
                        backgroundColor: cat.badgeBg,
                        color: cat.badgeText,
                      }}
                    >
                      {node.badge}
                    </span>
                  </div>
                  <div className="mt-2 truncate text-[14px] font-bold leading-snug tracking-[-0.015em] text-[var(--text-primary)]">
                    {node.name}
                  </div>
                </div>

                <p className="mt-1 truncate text-[12px] font-medium leading-snug text-[var(--text-secondary)]">
                  {node.subtitle}
                </p>

                {node.subBlocks && node.subBlocks.length > 0 ? (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {node.subBlocks.map((block) => (
                      <div
                        key={block.title}
                        className={[
                          "rounded-[8px] px-2 py-1.5",
                          isLight ? "bg-[#F2F4F6]" : "bg-[#14171D]",
                        ].join(" ")}
                      >
                        <div className="truncate text-[12px] font-bold text-[var(--text-primary)]">
                          {block.title}
                        </div>
                        <div className="mt-0.5 truncate text-[12px] font-medium text-[var(--text-secondary)]">
                          {block.subtitle}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </button>
            );
          })}

          {/* Layer 4: Collision-Resolved Gutter Protocol & Payload Labels */}
          {visibleLabels.map((label) => (
            <div
              key={`label-${label.id}`}
              data-testid={`edge-label-${label.id}`}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-[8px] border px-2 py-0.5 text-[12px] leading-tight transition-transform duration-150"
              style={{
                left: `${label.x}px`,
                top: `${label.y}px`,
                backgroundColor: isLight ? "#FFFFFF" : "#181B22",
                borderColor: label.isHovered
                  ? label.color
                  : isLight
                    ? "#D5DBE3"
                    : "#384152",
                color: isLight ? "#191F28" : "#F4F5F7",
                boxShadow: "var(--shadow-card)",
                transform: label.isHovered
                  ? "translate(-50%, -50%) scale(1.04)"
                  : "translate(-50%, -50%)",
                zIndex: label.isHovered ? 35 : 20,
              }}
            >
              <span className="font-bold" style={{ color: label.color }}>
                {label.protocol}
              </span>
              {label.showPayload ? (
                <>
                  <span className="mx-1 text-[var(--text-tertiary)]">·</span>
                  <span className="font-medium text-[var(--text-primary)]">{label.payload}</span>
                </>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
