import type { ArchitectureSpec, DomainId } from "../types";

export interface HighlightState {
  activeNodeIds: Set<string>;
  activeEdgeIds: Set<string>;
  activeZoneIds: Set<string>;
}

export function computeHighlightState(
  spec: ArchitectureSpec,
  selectedDomain: DomainId,
  selectedNodeId: string | null,
): HighlightState {
  if (selectedDomain === "all") {
    const allNodes = new Set(spec.nodes.map((node) => node.id));
    const allEdges = new Set(spec.edges.map((edge) => edge.id));
    const allZones = new Set(spec.zones.map((zone) => zone.id));

    if (!selectedNodeId) {
      return {
        activeNodeIds: allNodes,
        activeEdgeIds: allEdges,
        activeZoneIds: allZones,
      };
    }

    // When a node is clicked in "all" view, keep the full architecture visible
    // while letting the canvas emphasize its direct edges separately.
    return {
      activeNodeIds: allNodes,
      activeEdgeIds: allEdges,
      activeZoneIds: allZones,
    };
  }

  const activeEdgeIds = new Set<string>();
  const activeNodeIds = new Set<string>();
  const activeZoneIds = new Set<string>();
  const nodeById = new Map(spec.nodes.map((node) => [node.id, node]));

  for (const edge of spec.edges) {
    if (edge.domains.includes(selectedDomain)) {
      activeEdgeIds.add(edge.id);
      activeNodeIds.add(edge.from);
      activeNodeIds.add(edge.to);
    }
  }

  for (const nodeId of activeNodeIds) {
    const node = nodeById.get(nodeId);
    if (node) {
      activeZoneIds.add(node.zoneId);
    }
  }

  return { activeNodeIds, activeEdgeIds, activeZoneIds };
}
