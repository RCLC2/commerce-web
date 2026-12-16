import type { ThemeMode } from "../lib/theme";
import type { DomainId } from "../types";

interface ArchitectureOverviewProps {
  theme: ThemeMode;
  onJumpToDomain: (domainId: DomainId) => void;
}

interface TopologyNode {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  sub: string;
  accent: "blue" | "slate" | "teal" | "green" | "violet" | "amber" | "dark";
  glyph:
    | "user"
    | "next"
    | "funnel"
    | "go"
    | "img"
    | "worker"
    | "cdc"
    | "db"
    | "es"
    | "temporal"
    | "cursus"
    | "kfp"
    | "langfuse"
    | "gpu"
    | "s3"
    | "pay"
    | "ai";
  targetDomain: DomainId;
}

const NODES: TopologyNode[] = [
  // Edge / Client
  { id: "user", x: 24, y: 88, w: 136, h: 66, title: "Client", sub: "Browser", accent: "slate", glyph: "user", targetDomain: "all" },
  { id: "web", x: 24, y: 186, w: 136, h: 68, title: "commerce-web", sub: "Next.js · Vercel", accent: "dark", glyph: "next", targetDomain: "all" },
  { id: "funnel", x: 186, y: 186, w: 130, h: 68, title: "Public Ingress", sub: "Public Funnel", accent: "blue", glyph: "funnel", targetDomain: "order-settlement" },

  // External Cloud (bottom-left)
  { id: "pay", x: 24, y: 344, w: 132, h: 62, title: "Toss · Lemon", sub: "Payment", accent: "slate", glyph: "pay", targetDomain: "order-settlement" },
  { id: "s3", x: 176, y: 344, w: 132, h: 62, title: "AWS S3", sub: "Media · Snapshot", accent: "amber", glyph: "s3", targetDomain: "product-display-search" },
  { id: "gemini", x: 100, y: 432, w: 140, h: 62, title: "Gemini · Slack", sub: "Image AI · Alert", accent: "teal", glyph: "ai", targetDomain: "outfit-synthetic-ai" },

  // K3s Application Runtime
  { id: "api", x: 374, y: 92, w: 164, h: 74, title: "commerce-api", sub: "Go · Blue/Green", accent: "blue", glyph: "go", targetDomain: "order-settlement" },
  { id: "imgproxy", x: 374, y: 194, w: 164, h: 62, title: "imgproxy", sub: "Internal Resize", accent: "slate", glyph: "img", targetDomain: "product-display-search" },
  { id: "tworker", x: 374, y: 286, w: 164, h: 72, title: "Temporal Worker", sub: "Order · Outfit · AI", accent: "blue", glyph: "worker", targetDomain: "outfit-synthetic-ai" },
  { id: "cworker", x: 374, y: 382, w: 164, h: 72, title: "Cursus Worker", sub: "7 Consumers", accent: "green", glyph: "worker", targetDomain: "ads-experiment-cdc" },
  { id: "cdc", x: 374, y: 472, w: 164, h: 58, title: "Tabellarius CDC", sub: "MySQL Binlog", accent: "green", glyph: "cdc", targetDomain: "ads-experiment-cdc" },

  // K3s Data & ML Platform
  { id: "mysql", x: 632, y: 92, w: 170, h: 72, title: "MySQL InnoDB", sub: "Primary Ledger", accent: "blue", glyph: "db", targetDomain: "order-settlement" },
  { id: "es", x: 632, y: 190, w: 170, h: 70, title: "Elasticsearch", sub: "Search · Vector", accent: "amber", glyph: "es", targetDomain: "product-display-search" },
  { id: "temporal", x: 632, y: 286, w: 170, h: 70, title: "Temporal", sub: "Workflow Engine", accent: "violet", glyph: "temporal", targetDomain: "delivery-fulfillment" },
  { id: "cursus", x: 632, y: 382, w: 170, h: 70, title: "Cursus Broker", sub: "Event Stream", accent: "green", glyph: "cursus", targetDomain: "ads-experiment-cdc" },
  { id: "kfp", x: 632, y: 472, w: 170, h: 58, title: "Kubeflow (KFP)", sub: "Weekly ML Train", accent: "violet", glyph: "kfp", targetDomain: "recommendation-ml" },

  // K3s Mac Observability Node (Langfuse)
  { id: "langfuse", x: 892, y: 96, w: 224, h: 78, title: "Langfuse (Web + Worker)", sub: "OTLP Traces · Prompts", accent: "dark", glyph: "langfuse", targetDomain: "outfit-synthetic-ai" },

  // Private Tailnet AI (Mac Studio)
  { id: "gpu", x: 892, y: 368, w: 224, h: 118, title: "Mac GPU Gateway", sub: "Single-Slot Inference", accent: "dark", glyph: "gpu", targetDomain: "outfit-synthetic-ai" },
];

function NodeGlyph({ glyph, x, y, color }: { glyph: TopologyNode["glyph"]; x: number; y: number; color: string }) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      {glyph === "user" && (
        <>
          <circle cx="9" cy="6" r="3" stroke={color} strokeWidth="1.6" fill="none" />
          <path d="M3.5 15.5c0-3 2.5-4.5 5.5-4.5s5.5 1.5 5.5 4.5" stroke={color} strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </>
      )}
      {glyph === "next" && (
        <>
          <circle cx="9" cy="9" r="7.5" fill="#191F28" />
          <path d="M6.2 12.2V5.8L12.6 13.8M11.8 5.8V9.8" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {glyph === "funnel" && (
        <>
          <circle cx="5" cy="5.5" r="1.4" fill={color} />
          <circle cx="9" cy="5.5" r="1.4" fill={color} />
          <circle cx="13" cy="5.5" r="1.4" fill={color} />
          <circle cx="9" cy="9.5" r="1.4" fill={color} />
          <circle cx="9" cy="13.5" r="1.4" fill={color} />
        </>
      )}
      {glyph === "go" && (
        <>
          <rect x="0" y="1" width="18" height="16" rx="4" fill="#00ADD8" />
          <text x="9" y="12" textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="700">Go</text>
        </>
      )}
      {glyph === "img" && (
        <>
          <rect x="2.5" y="3.5" width="13" height="11" rx="2" stroke={color} strokeWidth="1.5" fill="none" />
          <circle cx="6.5" cy="7" r="1.2" fill={color} />
          <path d="M4 13l3.2-3.2 2.4 2.4 2.2-2.2 2.2 3" stroke={color} strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {glyph === "worker" && (
        <>
          <rect x="4.5" y="4.5" width="9" height="9" rx="1.8" stroke={color} strokeWidth="1.5" fill="none" />
          <path d="M7 2v2.5M11 2v2.5M7 13.5V16M11 13.5V16M2 7h2.5M2 11h2.5M13.5 7H16M13.5 11H16" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
      {glyph === "cdc" && (
        <>
          <path d="M3 6h9M9.5 3.5L12 6l-2.5 2.5M15 12H6M8.5 9.5L6 12l2.5 2.5" stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {glyph === "db" && (
        <>
          <ellipse cx="9" cy="4.8" rx="5.5" ry="2.2" stroke={color} strokeWidth="1.5" fill="none" />
          <path d="M3.5 4.8v8.4c0 1.2 2.5 2.2 5.5 2.2s5.5-1 5.5-2.2V4.8M3.5 9c0 1.2 2.5 2.2 5.5 2.2s5.5-1 5.5-2.2" stroke={color} strokeWidth="1.5" fill="none" />
        </>
      )}
      {glyph === "es" && (
        <>
          <path d="M3.5 5.5h8.5c1.5 0 2.5-.8 2.5-1.8M2.5 9h12M3.5 12.5h8.5c1.5 0 2.5.8 2.5 1.8" stroke={color} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </>
      )}
      {glyph === "temporal" && (
        <>
          <path d="M4 5.5h10M9 5.5v9M6 11l3 3.5 3-3.5" stroke={color} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {glyph === "cursus" && (
        <>
          <path d="M2.5 6.5h11l-2.5-2.5M15.5 11.5h-11l2.5 2.5" stroke={color} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {glyph === "kfp" && (
        <>
          <polygon points="9,2.2 15,5.6 15,12.4 9,15.8 3,12.4 3,5.6" stroke={color} strokeWidth="1.5" fill="none" />
          <circle cx="9" cy="9" r="2" fill={color} />
        </>
      )}
      {glyph === "langfuse" && (
        <>
          <rect x="0.5" y="0.5" width="17" height="17" rx="4" fill="#0066FF" />
          <path d="M5 5v8h5M8.5 8.5H13.5M11.5 6.5l2 2-2 2" stroke="#FFFFFF" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {glyph === "gpu" && (
        <>
          <rect x="0.5" y="0.5" width="17" height="17" rx="4" fill="#252D3A" />
          <path d="M9 3.8l1.4 3.4L13.8 8.6 10.4 10 9 13.4 7.6 10 4.2 8.6l3.4-1.4L9 3.8z" fill="#60A5FA" />
        </>
      )}
      {glyph === "s3" && (
        <>
          <path d="M3.5 6L9 3.2 14.5 6 9 8.8 3.5 6zM3.5 6v6L9 14.8 14.5 12V6M9 8.8v6" stroke={color} strokeWidth="1.4" fill="none" strokeLinejoin="round" />
        </>
      )}
      {glyph === "pay" && (
        <>
          <rect x="2.5" y="4.5" width="13" height="9" rx="1.8" stroke={color} strokeWidth="1.5" fill="none" />
          <path d="M2.5 7.5h13" stroke={color} strokeWidth="1.5" />
        </>
      )}
      {glyph === "ai" && (
        <>
          <path d="M9 2.5c.7 3.8 2.7 5.8 6.5 6.5-3.8.7-5.8 2.7-6.5 6.5-.7-3.8-2.7-5.8-6.5-6.5 3.8-.7 5.8-2.7 6.5-6.5z" fill={color} />
        </>
      )}
    </g>
  );
}

/**
 * Genuine structural system architecture topology diagram (Section 1).
 * Spatial orthogonal wiring showing actual cluster boundaries, services, and data flows.
 */
export function ArchitectureOverview({
  theme,
  onJumpToDomain,
}: ArchitectureOverviewProps) {
  const isLight = theme === "light";

  const surface = isLight ? "#FFFFFF" : "#181B22";
  const canvasBg = isLight ? "#F9FAFB" : "#12151B";
  const ink = isLight ? "#191F28" : "#F4F5F7";
  const subInk = isLight ? "#4E5968" : "#B8C0CC";
  const muted = isLight ? "#5C6773" : "#949EA8";
  const border = isLight ? "#E5E8EB" : "#2D3442";
  const zoneBorder = isLight ? "#B8C2CC" : "#3A4354";
  const zoneFill = isLight ? "rgba(25,31,40,0.02)" : "rgba(255,255,255,0.02)";

  const syncColor = isLight ? "#005AE0" : "#4D94FF";
  const asyncColor = isLight ? "#007A29" : "#34D399";
  const batchColor = isLight ? "#5B35D5" : "#A78BFA";

  const accentColorMap: Record<TopologyNode["accent"], { fg: string; tint: string }> = {
    blue: { fg: isLight ? "#005AE0" : "#60A5FA", tint: isLight ? "#EBF3FF" : "#162642" },
    slate: { fg: isLight ? "#333D4B" : "#CBD5E1", tint: isLight ? "#F2F4F6" : "#252B37" },
    teal: { fg: isLight ? "#0F766E" : "#2DD4BF", tint: isLight ? "#E6F7F5" : "#123232" },
    green: { fg: isLight ? "#007A29" : "#34D399", tint: isLight ? "#E8F8EE" : "#122E1E" },
    violet: { fg: isLight ? "#5B35D5" : "#A78BFA", tint: isLight ? "#F1EDFF" : "#241C42" },
    amber: { fg: isLight ? "#B45309" : "#FBBF24", tint: isLight ? "#FFF7E6" : "#332712" },
    dark: { fg: "#FFFFFF", tint: "#191F28" },
  };

  return (
    <section
      id="overview"
      aria-label="전체 시스템 아키텍처 구조도"
      data-testid="architecture-overview"
      className="overflow-hidden rounded-[16px]"
      style={{
        backgroundColor: canvasBg,
        border: `1px solid ${border}`,
        boxShadow: "var(--shadow-card)",
      }}
    >
      <div className="w-full overflow-x-auto p-3 sm:p-4">
        <svg
          viewBox="0 0 1160 568"
          className="mx-auto block h-auto w-full min-w-[920px] max-w-[1440px]"
          role="img"
          aria-label="Commerce System Topology Diagram"
        >
          <defs>
            <marker id="ov-sync" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill={syncColor} />
            </marker>
            <marker id="ov-sync-s" viewBox="0 0 10 10" refX="1.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 10 1.2 L 1 5 L 10 8.8 z" fill={syncColor} />
            </marker>
            <marker id="ov-async" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill={asyncColor} />
            </marker>
            <marker id="ov-batch" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill={batchColor} />
            </marker>
          </defs>

          {/* ── Layer 1: Architectural Trust & Network Boundaries ── */}
          {/* Public / Edge */}
          <rect x="12" y="52" width="316" height="224" rx="14" fill={zoneFill} stroke={zoneBorder} strokeWidth="1.3" strokeDasharray="6 5" />
          <text x="26" y="73" fill={muted} fontSize="11" fontWeight="700" letterSpacing="0.04em">PUBLIC / EDGE</text>

          {/* External Cloud */}
          <rect x="12" y="302" width="316" height="214" rx="14" fill={zoneFill} stroke={zoneBorder} strokeWidth="1.3" strokeDasharray="6 5" />
          <text x="26" y="324" fill={muted} fontSize="11" fontWeight="700" letterSpacing="0.04em">EXTERNAL CLOUD &amp; SAAS</text>

          {/* K3s Cluster Outer L-Shaped Boundary (encloses commerce + Data/ML + Observability, keeps Mac Studio outside) */}
          <path
            d="M 364 24 H 1128 Q 1144 24 1144 40 V 314 Q 1144 330 1128 330 H 856 Q 840 330 840 346 V 538 Q 840 554 824 554 H 364 Q 348 554 348 538 V 40 Q 348 24 364 24 Z"
            fill={isLight ? "rgba(0,102,255,0.018)" : "rgba(77,148,255,0.03)"}
            stroke={isLight ? "#8AB4F8" : "#2D4B7A"}
            strokeWidth="1.5"
            strokeDasharray="7 5"
          />
          <text x="364" y="45" fill={syncColor} fontSize="11.5" fontWeight="700" letterSpacing="0.04em">K3S CLUSTER (DEFAULT-DENY NETWORKPOLICY)</text>

          {/* K3s Sub-boundary: App Runtime */}
          <rect x="362" y="60" width="188" height="482" rx="12" fill={zoneFill} stroke={zoneBorder} strokeWidth="1.1" strokeDasharray="4 4" />
          <text x="374" y="79" fill={muted} fontSize="10.5" fontWeight="700">commerce</text>

          {/* K3s Sub-boundary: Data & Platform */}
          <rect x="618" y="60" width="198" height="482" rx="12" fill={zoneFill} stroke={zoneBorder} strokeWidth="1.1" strokeDasharray="4 4" />
          <text x="630" y="79" fill={muted} fontSize="10.5" fontWeight="700">DATA · SEARCH · ML</text>

          {/* K3s Sub-boundary: Mac Observability Node */}
          <rect x="876" y="60" width="256" height="262" rx="12" fill={zoneFill} stroke={zoneBorder} strokeWidth="1.1" strokeDasharray="4 4" />
          <text x="890" y="79" fill={muted} fontSize="10.5" fontWeight="700">OBSERVABILITY NODE</text>

          {/* Private Tailnet AI Boundary */}
          <rect x="876" y="338" width="256" height="196" rx="12" fill="#191F28" stroke="#2D3748" strokeWidth="1.2" />
          <text x="892" y="357" fill="#93C5FD" fontSize="10.5" fontWeight="700" letterSpacing="0.04em">PRIVATE TAILNET · MAC STUDIO</text>

          {/* ── Layer 2: Orthogonal Architectural Wiring ── */}
          {/* User -> Web -> Funnel -> API */}
          <path d="M 92 154 V 186" fill="none" stroke={syncColor} strokeWidth="1.8" markerEnd="url(#ov-sync)" />
          <path d="M 160 220 H 186" fill="none" stroke={syncColor} strokeWidth="1.8" markerEnd="url(#ov-sync)" />
          <path d="M 316 220 H 332 Q 340 220 340 212 V 128 Q 340 120 348 120 H 374" fill="none" stroke={syncColor} strokeWidth="2" markerEnd="url(#ov-sync)" />

          {/* API -> imgproxy -> S3 */}
          <path d="M 456 166 V 194" fill="none" stroke={syncColor} strokeWidth="1.6" markerEnd="url(#ov-sync)" />
          <path d="M 374 225 H 336 Q 328 225 328 233 V 356 Q 328 364 320 364 H 308" fill="none" stroke={syncColor} strokeWidth="1.5" markerEnd="url(#ov-sync)" />

          {/* API <-> Payment */}
          <path d="M 374 146 H 348 Q 340 146 340 154 V 284 Q 340 292 332 292 H 98 Q 90 292 90 300 V 344" fill="none" stroke={syncColor} strokeWidth="1.5" markerStart="url(#ov-sync-s)" markerEnd="url(#ov-sync)" />

          {/* Temporal Worker -> S3 & Gemini/Slack */}
          <path d="M 374 316 H 346 Q 338 316 338 324 V 374 Q 338 382 330 382 H 308" fill="none" stroke={batchColor} strokeWidth="1.5" strokeDasharray="7 3 2 3" markerEnd="url(#ov-batch)" />
          <path d="M 374 334 H 344 Q 336 334 336 342 V 455 Q 336 463 328 463 H 240" fill="none" stroke={syncColor} strokeWidth="1.5" markerEnd="url(#ov-sync)" />

          {/* S3 -> Kubeflow (bottom bypass) */}
          <path d="M 242 406 V 544 Q 242 552 250 552 H 709 Q 717 552 717 544 V 530" fill="none" stroke={batchColor} strokeWidth="1.6" strokeDasharray="7 3 2 3" markerEnd="url(#ov-batch)" />

          {/* API -> MySQL, ES, Temporal, Cursus */}
          <path d="M 538 116 H 632" fill="none" stroke={syncColor} strokeWidth="2" markerStart="url(#ov-sync-s)" markerEnd="url(#ov-sync)" />
          <path d="M 538 134 H 576 Q 584 134 584 142 V 206 Q 584 214 592 214 H 632" fill="none" stroke={syncColor} strokeWidth="1.7" markerEnd="url(#ov-sync)" />
          <path d="M 538 148 H 566 Q 574 148 574 156 V 300 Q 574 308 582 308 H 632" fill="none" stroke={syncColor} strokeWidth="1.5" markerEnd="url(#ov-sync)" />
          <path d="M 538 158 H 556 Q 564 158 564 166 V 396 Q 564 404 572 404 H 632" fill="none" stroke={asyncColor} strokeWidth="1.6" strokeDasharray="5 3" markerEnd="url(#ov-async)" />

          {/* Temporal <-> Temporal Worker */}
          <path d="M 632 326 H 538" fill="none" stroke={batchColor} strokeWidth="1.7" strokeDasharray="7 3 2 3" markerEnd="url(#ov-batch)" />
          {/* Temporal Worker <-> MySQL */}
          <path d="M 538 302 H 592 Q 600 302 600 294 V 148 Q 600 140 608 140 H 632" fill="none" stroke={syncColor} strokeWidth="1.5" markerEnd="url(#ov-sync)" />

          {/* Cursus -> Cursus Worker -> ES & MySQL */}
          <path d="M 632 422 H 538" fill="none" stroke={asyncColor} strokeWidth="1.7" strokeDasharray="5 3" markerEnd="url(#ov-async)" />
          <path d="M 538 398 H 600 Q 608 398 608 390 V 242 Q 608 234 616 234 H 632" fill="none" stroke={asyncColor} strokeWidth="1.5" strokeDasharray="5 3" markerEnd="url(#ov-async)" />

          {/* MySQL Binlog -> Tabellarius CDC -> Cursus */}
          <path d="M 632 154 H 608 Q 600 154 600 162 V 486 Q 600 494 592 494 H 538" fill="none" stroke={asyncColor} strokeWidth="1.4" strokeDasharray="5 3" markerEnd="url(#ov-async)" />
          <path d="M 538 510 H 584 Q 592 510 592 502 V 444 Q 592 436 600 436 H 632" fill="none" stroke={asyncColor} strokeWidth="1.5" strokeDasharray="5 3" markerEnd="url(#ov-async)" />

          {/* KFP -> ES (right gutter of col 3) */}
          <path d="M 802 500 H 826 Q 834 500 834 492 V 234 Q 834 226 826 226 H 802" fill="none" stroke={batchColor} strokeWidth="1.6" strokeDasharray="7 3 2 3" markerEnd="url(#ov-batch)" />

          {/* Temporal Worker -> Langfuse (routed cleanly via top K3s corridor, zero node crossings) */}
          <path d="M 538 292 H 604 Q 612 292 612 284 V 58 Q 612 50 620 50 H 848 Q 856 50 856 58 V 126 Q 856 134 864 134 H 892" fill="none" stroke={asyncColor} strokeWidth="1.8" strokeDasharray="5 3" markerEnd="url(#ov-async)" />

          {/* Temporal Worker -> Mac GPU Gateway (routed cleanly through horizontal gap y=369 between Temporal & Cursus) */}
          <path d="M 538 346 H 584 Q 592 346 592 354 V 361 Q 592 369 600 369 H 852 Q 860 369 860 377 V 418 Q 860 426 868 426 H 892" fill="none" stroke={syncColor} strokeWidth="1.8" markerStart="url(#ov-sync-s)" markerEnd="url(#ov-sync)" />

          {/* Langfuse -> internal 4 stores */}
          <path d="M 1004 174 V 202" fill="none" stroke={asyncColor} strokeWidth="1.5" strokeDasharray="4 3" markerEnd="url(#ov-async)" />

          {/* Compact Protocol Callout Chips on key trunks */}
          {[
            { x: 340, y: 170, text: "HTTPS", color: syncColor },
            { x: 584, y: 108, text: "SQL", color: syncColor },
            { x: 734, y: 50, text: "OTLP", color: asyncColor },
            { x: 860, y: 396, text: "Tailnet", color: syncColor },
            { x: 488, y: 552, text: "S3 Snapshot", color: batchColor },
          ].map((tag) => (
            <g key={tag.text} transform={`translate(${tag.x}, ${tag.y})`}>
              <rect x="-32" y="-10" width="64" height="20" rx="6" fill={surface} stroke={border} strokeWidth="1" />
              <text x="0" y="3.5" textAnchor="middle" fill={tag.color} fontSize="10" fontWeight="700">
                {tag.text}
              </text>
            </g>
          ))}

          {/* ── Layer 3: Architectural Node Tiles ── */}
          {NODES.map((n) => {
            const isDarkCard = n.id === "gpu";
            const colors = accentColorMap[n.accent];
            const cardFill = isDarkCard ? "#232B38" : surface;
            const cardBorder = isDarkCard ? "#364154" : n.id === "api" ? syncColor : border;
            const titleFill = isDarkCard ? "#FFFFFF" : ink;
            const subFill = isDarkCard ? "#CBD5E1" : subInk;

            return (
              <g
                key={n.id}
                onClick={() => onJumpToDomain(n.targetDomain)}
                style={{ cursor: "pointer" }}
              >
                <rect
                  x={n.x}
                  y={n.y}
                  width={n.w}
                  height={n.h}
                  rx="10"
                  fill={cardFill}
                  stroke={cardBorder}
                  strokeWidth={n.id === "api" ? "1.8" : "1.1"}
                />
                {/* Icon Medallion */}
                <rect
                  x={n.x + 10}
                  y={n.y + 12}
                  width="28"
                  height="28"
                  rx="7"
                  fill={isDarkCard ? "#191F28" : colors.tint}
                />
                <NodeGlyph glyph={n.glyph} x={n.x + 15} y={n.y + 17} color={colors.fg} />

                {/* Text */}
                <text x={n.x + 46} y={n.y + 25} fill={titleFill} fontSize="12" fontWeight="700">
                  {n.title}
                </text>
                <text x={n.x + 46} y={n.y + 41} fill={subFill} fontSize="10.5" fontWeight="500">
                  {n.sub}
                </text>

                {/* Sub-chips inside Mac GPU Gateway */}
                {n.id === "gpu" && (
                  <>
                    <rect x={n.x + 12} y={n.y + 56} width="96" height="48" rx="7" fill="#191F28" stroke="#364154" strokeWidth="1" />
                    <text x={n.x + 22} y={n.y + 76} fill="#93C5FD" fontSize="11" fontWeight="700">Qwen</text>
                    <text x={n.x + 22} y={n.y + 92} fill="#CBD5E1" fontSize="9.5">MLX-VLM</text>

                    <rect x={n.x + 116} y={n.y + 56} width="96" height="48" rx="7" fill="#191F28" stroke="#364154" strokeWidth="1" />
                    <text x={n.x + 126} y={n.y + 76} fill="#93C5FD" fontSize="11" fontWeight="700">Klein</text>
                    <text x={n.x + 126} y={n.y + 92} fill="#CBD5E1" fontSize="9.5">MFLUX</text>
                  </>
                )}
              </g>
            );
          })}

          {/* Langfuse Dedicated 4 Internal Datastores (compact 2x2 grid inside Observability Node) */}
          {[
            { x: 892, y: 204, title: "PostgreSQL", sub: "Meta" },
            { x: 1008, y: 204, title: "Redis/Valkey", sub: "Queue" },
            { x: 892, y: 260, title: "SeaweedFS", sub: "S3 Buffer" },
            { x: 1008, y: 260, title: "ClickHouse", sub: "OLAP" },
          ].map((store) => (
            <g
              key={store.title}
              onClick={() => onJumpToDomain("outfit-synthetic-ai")}
              style={{ cursor: "pointer" }}
            >
              <rect x={store.x} y={store.y} width="108" height="46" rx="8" fill={surface} stroke={border} strokeWidth="1" />
              <text x={store.x + 10} y={store.y + 20} fill={ink} fontSize="11" fontWeight="700">
                {store.title}
              </text>
              <text x={store.x + 10} y={store.y + 35} fill={subInk} fontSize="10" fontWeight="500">
                {store.sub}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </section>
  );
}
