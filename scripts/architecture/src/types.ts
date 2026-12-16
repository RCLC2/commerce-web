export type ConnectionKind = "sync-api" | "async-event" | "batch";

export type NodeCategory =
  | "app"
  | "gateway"
  | "worker"
  | "database"
  | "search"
  | "cache"
  | "storage"
  | "messaging"
  | "batch"
  | "ai"
  | "external";

export type SemanticGroup = "runtime" | "data-platform" | "ai-external";

export type AnchorSide = "top" | "right" | "bottom" | "left";

export type DomainId =
  | "all"
  | "order-settlement"
  | "delivery-fulfillment"
  | "product-display-search"
  | "recommendation-ml"
  | "outfit-synthetic-ai"
  | "ads-experiment-cdc";

export interface NetworkZone {
  id: string;
  label: string;
  subtitle: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface NodeSubBlock {
  title: string;
  subtitle: string;
}

export interface ArchNodeDetail {
  role: string;
  responsibilities: string[];
}

export interface ArchNode {
  id: string;
  zoneId: string;
  name: string;
  badge: string;
  subtitle: string;
  category: NodeCategory;
  subBlocks?: NodeSubBlock[];
  detail: ArchNodeDetail;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ArchEdge {
  id: string;
  from: string;
  to: string;
  direction: "forward" | "bidirectional";
  kind: ConnectionKind;
  protocol: string;
  payload: string;
  domains: Exclude<DomainId, "all">[];
  fromSide: AnchorSide;
  toSide: AnchorSide;
  fromOffset?: number;
  toOffset?: number;
  /** Vertical gutter x-coordinate for orthogonal elbow routing */
  laneX?: number;
  /** Optional horizontal bypass y-coordinate (for cross-column top/bottom routing) */
  viaY?: number;
  /** Second vertical gutter x-coordinate when using a horizontal bypass channel */
  laneX2?: number;
  labelOffset?: { x: number; y: number };
}

export interface DomainTab {
  id: DomainId;
  label: string;
  summary: string;
  packages?: string[];
}

export interface ArchitectureSpec {
  title: string;
  subtitle: string;
  snapshotDate: string;
  canvas: {
    width: number;
    height: number;
  };
  domains: DomainTab[];
  zones: NetworkZone[];
  nodes: ArchNode[];
  edges: ArchEdge[];
}
