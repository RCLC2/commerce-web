import { useEffect, useMemo, useRef, useState } from "react";
import { computeHighlightState } from "../lib/filter";
import type { ThemeMode } from "../lib/theme";
import type { ArchitectureSpec, DomainId } from "../types";
import { ArchitectureOverview } from "./ArchitectureOverview";
import { DiagramCanvas } from "./DiagramCanvas";
import { DomainTabs } from "./DomainTabs";
import { LegendBar } from "./LegendBar";
import { NodeDetailPanel } from "./NodeDetailPanel";

interface ArchitectureAppProps {
  spec: ArchitectureSpec;
  initialDomain?: DomainId;
}

function resolveInitialDomain(spec: ArchitectureSpec, fallback: DomainId): DomainId {
  if (typeof window === "undefined") return fallback;
  const param = new URLSearchParams(window.location.search).get("domain");
  if (param && spec.domains.some((d) => d.id === param)) {
    return param as DomainId;
  }
  return fallback;
}

export function ArchitectureApp({ spec, initialDomain = "all" }: ArchitectureAppProps) {
  const [selectedDomain, setSelectedDomain] = useState<DomainId>(() =>
    resolveInitialDomain(spec, initialDomain),
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeMode>("light");
  const explorerRef = useRef<HTMLElement | null>(null);
  const isLight = theme === "light";

  const highlight = useMemo(
    () => computeHighlightState(spec, selectedDomain, selectedNodeId),
    [spec, selectedDomain, selectedNodeId],
  );

  const selectedNode = useMemo(
    () => spec.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [spec.nodes, selectedNodeId],
  );

  const selectedZone = useMemo(
    () =>
      selectedNode ? spec.zones.find((z) => z.id === selectedNode.zoneId) ?? null : null,
    [spec.zones, selectedNode],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedNodeId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleDomainSelect = (domainId: DomainId) => {
    setSelectedDomain(domainId);
    setSelectedNodeId(null);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (domainId === "all") {
        url.searchParams.delete("domain");
      } else {
        url.searchParams.set("domain", domainId);
      }
      window.history.replaceState(null, "", url.toString());
    }
  };

  const jumpToExplorer = (domainId: DomainId) => {
    handleDomainSelect(domainId);
    explorerRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  };

  return (
    <div
      data-theme={theme}
      className="min-h-screen bg-[var(--surface-page)] text-[var(--text-primary)] transition-colors duration-200"
    >
      {/* Minimal Sticky Top Bar */}
      <nav
        aria-label="상단 바"
        className={[
          "sticky top-0 z-30 border-b backdrop-blur-md",
          isLight ? "border-[#E5E8EB] bg-white/92" : "border-[#282E39] bg-[#111318]/92",
        ].join(" ")}
      >
        <div className="mx-auto flex h-14 max-w-[1580px] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-[#0066FF] text-[13px] font-bold text-white">
              C
            </span>
            <h1 className="text-[16px] font-bold tracking-[-0.02em] text-[var(--text-primary)]">
              {spec.title}
            </h1>
            <span className="text-[12px] font-medium text-[var(--text-tertiary)]">
              {spec.snapshotDate}
            </span>
          </div>

          <div className="flex items-center gap-5">
            <div className="hidden items-center gap-5 text-[14px] font-medium sm:flex">
              <a
                href="#overview"
                className="text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
              >
                전체 도식도
              </a>
              <a
                href="#explorer"
                className="text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
              >
                상세 아키텍처
              </a>
            </div>
            <button
              type="button"
              data-testid="theme-toggle"
              onClick={() => setTheme((prev) => (prev === "light" ? "dark" : "light"))}
              className={[
                "rounded-[8px] px-3 py-1.5 text-[12px] font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF]",
                isLight
                  ? "bg-[#F2F4F6] text-[#191F28] hover:bg-[#E5E8EB]"
                  : "bg-[#222630] text-[#F4F5F7] hover:bg-[#2C313E]",
              ].join(" ")}
            >
              {isLight ? "다크" : "라이트"}
            </button>
          </div>
        </div>
      </nav>

      <div className="mx-auto flex max-w-[1580px] flex-col gap-12 px-4 py-8 sm:px-6">
        {/* Section 1: Static Big-Picture System Architecture Schematic */}
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[24px] font-bold tracking-[-0.025em] text-[var(--text-primary)]">
              System Overview
            </h2>
            <span className="text-[12px] font-medium text-[var(--text-tertiary)]">
              {spec.nodes.length} Components · {spec.zones.length} Zones · {spec.edges.length} Flows
            </span>
          </div>
          <ArchitectureOverview theme={theme} onJumpToDomain={jumpToExplorer} />
        </div>

        {/* Section 2: Detailed Interactive Domain Architecture Explorer */}
        <section
          id="explorer"
          ref={explorerRef}
          className="flex scroll-mt-20 flex-col gap-4"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[24px] font-bold tracking-[-0.025em] text-[var(--text-primary)]">
              Interactive Architecture
            </h2>
            <span className="text-[12px] font-medium text-[var(--text-secondary)]">
              <strong className="font-bold text-[var(--text-primary)]">
                {highlight.activeNodeIds.size}
              </strong>
              /{spec.nodes.length} ·{" "}
              <strong className="font-bold text-[var(--text-primary)]">
                {highlight.activeEdgeIds.size}
              </strong>
            </span>
          </div>

          <div
            className={[
              "flex flex-wrap items-center justify-between gap-3 rounded-[12px] p-2",
              isLight ? "bg-[#F2F4F6]" : "bg-[#181B22]",
            ].join(" ")}
          >
            <DomainTabs
              domains={spec.domains}
              selectedDomain={selectedDomain}
              theme={theme}
              onSelect={handleDomainSelect}
            />
          </div>

          <main>
            <DiagramCanvas
              spec={spec}
              selectedDomain={selectedDomain}
              selectedNodeId={selectedNodeId}
              highlight={highlight}
              theme={theme}
              onSelectNode={setSelectedNodeId}
            />
          </main>

          <LegendBar theme={theme} />
        </section>
      </div>

      <NodeDetailPanel
        node={selectedNode}
        zone={selectedZone}
        edges={spec.edges}
        nodes={spec.nodes}
        theme={theme}
        onSelectNode={setSelectedNodeId}
        onClose={() => setSelectedNodeId(null)}
      />
    </div>
  );
}
