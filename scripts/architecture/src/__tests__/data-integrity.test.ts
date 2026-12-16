import { describe, expect, it } from "vitest";
import { ARCHITECTURE_SPEC } from "../data/architecture-data";
import { routeEdge } from "../lib/edge-routing";
import { computeHighlightState } from "../lib/filter";
import { scanSpecForSensitiveData } from "../lib/security-guard";

describe("architecture-data integrity & security", () => {
  const nodeMap = new Map(ARCHITECTURE_SPEC.nodes.map((n) => [n.id, n]));
  const zoneMap = new Map(ARCHITECTURE_SPEC.zones.map((z) => [z.id, z]));
  const domainIds = new Set(ARCHITECTURE_SPEC.domains.map((d) => d.id));

  it("has unique zone, node, edge, and domain IDs", () => {
    expect(zoneMap.size).toBe(ARCHITECTURE_SPEC.zones.length);
    expect(nodeMap.size).toBe(ARCHITECTURE_SPEC.nodes.length);
    expect(new Set(ARCHITECTURE_SPEC.edges.map((e) => e.id)).size).toBe(
      ARCHITECTURE_SPEC.edges.length,
    );
    expect(domainIds.size).toBe(ARCHITECTURE_SPEC.domains.length);
  });

  it("maps every node to an existing network zone and fits inside its bounds", () => {
    for (const node of ARCHITECTURE_SPEC.nodes) {
      const zone = zoneMap.get(node.zoneId);
      expect(zone, `node ${node.id} references unknown zone ${node.zoneId}`).toBeDefined();
      if (!zone) continue;

      expect(node.x, `${node.id} left`).toBeGreaterThanOrEqual(zone.x);
      expect(node.y, `${node.id} top`).toBeGreaterThanOrEqual(zone.y);
      expect(node.x + node.width, `${node.id} right`).toBeLessThanOrEqual(zone.x + zone.width);
      expect(node.y + node.height, `${node.id} bottom`).toBeLessThanOrEqual(zone.y + zone.height);
    }
  });

  it("has no overlapping nodes", () => {
    const nodes = ARCHITECTURE_SPEC.nodes;
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const a = nodes[i];
        const b = nodes[j];
        const overlaps =
          a.x < b.x + b.width &&
          a.x + a.width > b.x &&
          a.y < b.y + b.height &&
          a.y + a.height > b.y;
        expect(overlaps, `nodes ${a.id} and ${b.id} overlap`).toBe(false);
      }
    }
  });

  it("validates every edge endpoint, domain reference, and SVG route", () => {
    for (const edge of ARCHITECTURE_SPEC.edges) {
      expect(nodeMap.has(edge.from), `edge ${edge.id} missing source ${edge.from}`).toBe(true);
      expect(nodeMap.has(edge.to), `edge ${edge.id} missing target ${edge.to}`).toBe(true);
      expect(edge.domains.length, `edge ${edge.id} has no domain`).toBeGreaterThan(0);

      for (const domainId of edge.domains) {
        expect(domainIds.has(domainId), `edge ${edge.id} has unknown domain ${domainId}`).toBe(
          true,
        );
      }

      const routed = routeEdge(edge, nodeMap);
      expect(routed.path).toContain("M ");
      expect(routed.points.length).toBeGreaterThanOrEqual(2);
      expect(Number.isFinite(routed.labelPoint.x)).toBe(true);
      expect(Number.isFinite(routed.labelPoint.y)).toBe(true);

      // Verify orthogonal routing: every segment is strictly horizontal or vertical
      for (let i = 0; i < routed.points.length - 1; i += 1) {
        const a = routed.points[i];
        const b = routed.points[i + 1];
        const isOrthogonal = Math.abs(a.x - b.x) < 0.5 || Math.abs(a.y - b.y) < 0.5;
        expect(isOrthogonal, `edge ${edge.id} segment ${i} is diagonal`).toBe(true);

        // Verify segment does not slash through the interior of any non-endpoint node
        for (const node of ARCHITECTURE_SPEC.nodes) {
          if (node.id === edge.from || node.id === edge.to) continue;
          const minX = Math.min(a.x, b.x);
          const maxX = Math.max(a.x, b.x);
          const minY = Math.min(a.y, b.y);
          const maxY = Math.max(a.y, b.y);
          const hitsInterior =
            maxX > node.x + 2 &&
            minX < node.x + node.width - 2 &&
            maxY > node.y + 2 &&
            minY < node.y + node.height - 2;
          expect(hitsInterior, `edge ${edge.id} cuts through node ${node.id}`).toBe(false);
        }
      }
    }
  });

  it("highlights a non-empty strict subset of nodes for every domain tab except 'all'", () => {
    for (const domain of ARCHITECTURE_SPEC.domains) {
      const state = computeHighlightState(ARCHITECTURE_SPEC, domain.id, null);
      if (domain.id === "all") {
        expect(state.activeNodeIds.size).toBe(ARCHITECTURE_SPEC.nodes.length);
        expect(state.activeEdgeIds.size).toBe(ARCHITECTURE_SPEC.edges.length);
      } else {
        expect(state.activeNodeIds.size).toBeGreaterThan(0);
        expect(state.activeNodeIds.size).toBeLessThan(ARCHITECTURE_SPEC.nodes.length);
        expect(state.activeEdgeIds.size).toBeGreaterThan(0);
      }
    }
  });

  it("contains zero sensitive internal addresses, ports, secrets, or external links", () => {
    const violations = scanSpecForSensitiveData(ARCHITECTURE_SPEC);
    expect(violations).toEqual([]);
  });

  it("security guard catches forbidden internal hostnames, IPs, ports, secrets, and URLs", () => {
    const poisoned = {
      ...ARCHITECTURE_SPEC,
      subtitle:
        "bad host example.ts.net 100.113.1.1 mysql:6446 commerce-server-secret https://internal.example",
    };
    const violations = scanSpecForSensitiveData(poisoned);
    expect(violations.length).toBeGreaterThanOrEqual(5);
  });

  it("keeps node detail concise without team/repo/ops links", () => {
    for (const node of ARCHITECTURE_SPEC.nodes) {
      expect(node.detail.role.length).toBeGreaterThan(8);
      expect(node.detail.responsibilities.length).toBeGreaterThanOrEqual(2);
      expect(node.detail.responsibilities.length).toBeLessThanOrEqual(5);
    }
  });
});
