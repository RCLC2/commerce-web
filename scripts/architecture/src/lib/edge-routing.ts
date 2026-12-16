import type { AnchorSide, ArchEdge, ArchNode } from "../types";

export interface Point {
  x: number;
  y: number;
}

export interface RoutedEdge {
  path: string;
  points: Point[];
  labelPoint: Point;
  start: Point;
  end: Point;
}

const CORNER_RADIUS = 8;

function getAnchorPoint(node: ArchNode, side: AnchorSide, offset = 0): Point {
  const cx = node.x + node.width / 2;
  const cy = node.y + node.height / 2;

  switch (side) {
    case "top":
      return { x: cx + offset, y: node.y };
    case "bottom":
      return { x: cx + offset, y: node.y + node.height };
    case "left":
      return { x: node.x, y: cy + offset };
    case "right":
      return { x: node.x + node.width, y: cy + offset };
  }
}

function deduplicatePoints(raw: Point[]): Point[] {
  const deduped: Point[] = [];
  for (const pt of raw) {
    const prev = deduped[deduped.length - 1];
    if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.5) {
      deduped.push(pt);
    }
  }
  // Remove collinear middle points
  const simplified: Point[] = [];
  for (let i = 0; i < deduped.length; i += 1) {
    const prev = simplified[simplified.length - 1];
    const curr = deduped[i];
    const next = deduped[i + 1];
    if (
      prev &&
      next &&
      ((Math.abs(prev.x - curr.x) < 0.5 && Math.abs(curr.x - next.x) < 0.5) ||
        (Math.abs(prev.y - curr.y) < 0.5 && Math.abs(curr.y - next.y) < 0.5))
    ) {
      continue;
    }
    simplified.push(curr);
  }
  return simplified;
}

function buildRoundedOrthogonalPath(points: Point[], radius = CORNER_RADIUS): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  if (points.length === 2) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} L ${points[1].x.toFixed(1)} ${points[1].y.toFixed(1)}`;
  }

  const cmds: string[] = [`M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`];

  for (let i = 1; i < points.length - 1; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];

    const v1x = curr.x - prev.x;
    const v1y = curr.y - prev.y;
    const len1 = Math.hypot(v1x, v1y);

    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const len2 = Math.hypot(v2x, v2y);

    const r = Math.min(radius, len1 / 2, len2 / 2);

    const pIn = {
      x: curr.x - (v1x / len1) * r,
      y: curr.y - (v1y / len1) * r,
    };
    const pOut = {
      x: curr.x + (v2x / len2) * r,
      y: curr.y + (v2y / len2) * r,
    };

    cmds.push(`L ${pIn.x.toFixed(1)} ${pIn.y.toFixed(1)}`);
    cmds.push(
      `Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${pOut.x.toFixed(1)} ${pOut.y.toFixed(1)}`,
    );
  }

  const last = points[points.length - 1];
  cmds.push(`L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`);
  return cmds.join(" ");
}

function pickLabelPoint(points: Point[], edge: ArchEdge): Point {
  if (points.length === 2) {
    return {
      x: (points[0].x + points[1].x) / 2 + (edge.labelOffset?.x ?? 0),
      y: (points[0].y + points[1].y) / 2 + (edge.labelOffset?.y ?? 0),
    };
  }

  // Prefer the dedicated horizontal bypass segment when viaY is set, otherwise
  // pick the longest middle segment (gutter segment) outside node interiors.
  let bestIdx = 1;
  let bestLen = -1;
  const startIdx = points.length >= 4 ? 1 : 0;
  const endIdx = points.length >= 4 ? points.length - 2 : points.length - 1;

  for (let i = startIdx; i < endIdx; i += 1) {
    const segLen = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
    if (segLen > bestLen) {
      bestLen = segLen;
      bestIdx = i;
    }
  }

  const a = points[bestIdx];
  const b = points[bestIdx + 1];
  return {
    x: (a.x + b.x) / 2 + (edge.labelOffset?.x ?? 0),
    y: (a.y + b.y) / 2 + (edge.labelOffset?.y ?? 0),
  };
}

/**
 * Deterministic rounded right-angle (orthogonal) connector router.
 * Every edge leaves and enters its node perpendicularly and travels through
 * explicit inter-zone gutters or top/bottom bypass channels.
 */
export function routeEdge(edge: ArchEdge, nodeMap: Map<string, ArchNode>): RoutedEdge {
  const source = nodeMap.get(edge.from);
  const target = nodeMap.get(edge.to);
  if (!source || !target) {
    throw new Error(`Cannot route edge "${edge.id}": missing node "${edge.from}" or "${edge.to}"`);
  }

  const start = getAnchorPoint(source, edge.fromSide, edge.fromOffset ?? 0);
  const end = getAnchorPoint(target, edge.toSide, edge.toOffset ?? 0);

  const raw: Point[] = [start];

  const isHorizontalFrom = edge.fromSide === "left" || edge.fromSide === "right";
  const isHorizontalTo = edge.toSide === "left" || edge.toSide === "right";

  if (edge.viaY !== undefined) {
    // Multi-column bypass path: exit into laneX -> travel horizontally along viaY -> enter target
    const lx1 =
      edge.laneX ??
      (edge.fromSide === "right" ? start.x + 28 : edge.fromSide === "left" ? start.x - 28 : start.x);
    if (isHorizontalFrom) {
      raw.push({ x: lx1, y: start.y });
      raw.push({ x: lx1, y: edge.viaY });
    } else {
      raw.push({ x: start.x, y: edge.viaY });
    }

    if (isHorizontalTo) {
      const lx2 =
        edge.laneX2 ??
        (edge.toSide === "left" ? end.x - 28 : end.x + 28);
      raw.push({ x: lx2, y: edge.viaY });
      raw.push({ x: lx2, y: end.y });
    } else {
      raw.push({ x: end.x, y: edge.viaY });
    }
  } else if (isHorizontalFrom && isHorizontalTo) {
    // Horizontal-to-horizontal: 2-bend elbow through explicit gutter laneX
    const midX =
      edge.laneX ??
      (edge.fromSide === edge.toSide
        ? edge.fromSide === "right"
          ? Math.max(start.x, end.x) + 28
          : Math.min(start.x, end.x) - 28
        : (start.x + end.x) / 2);
    raw.push({ x: midX, y: start.y });
    raw.push({ x: midX, y: end.y });
  } else if (!isHorizontalFrom && !isHorizontalTo) {
    // Vertical-to-vertical: straight line if aligned, else 2-bend elbow
    if (Math.abs(start.x - end.x) > 0.5) {
      const midY = (start.y + end.y) / 2;
      raw.push({ x: start.x, y: midY });
      raw.push({ x: end.x, y: midY });
    }
  } else if (isHorizontalFrom && !isHorizontalTo) {
    // Single-bend L-path (horizontal exit -> vertical entry)
    raw.push({ x: end.x, y: start.y });
  } else {
    // Single-bend L-path (vertical exit -> horizontal entry)
    raw.push({ x: start.x, y: end.y });
  }

  raw.push(end);

  const points = deduplicatePoints(raw);
  const path = buildRoundedOrthogonalPath(points);
  const labelPoint = pickLabelPoint(points, edge);

  return { path, points, labelPoint, start, end };
}
