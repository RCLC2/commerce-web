import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ArchitectureApp } from "../components/ArchitectureApp";
import { ARCHITECTURE_SPEC } from "../data/architecture-data";

describe("ArchitectureApp interactions", () => {
  afterEach(() => {
    cleanup();
    window.history.replaceState(null, "", "/");
  });
  it("renders static overview schematic, network zones, nodes, tabs, and bottom legend", () => {
    render(<ArchitectureApp spec={ARCHITECTURE_SPEC} />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(ARCHITECTURE_SPEC.title);
    expect(screen.getByTestId("architecture-overview")).toBeInTheDocument();
    expect(screen.getAllByRole("tab")).toHaveLength(ARCHITECTURE_SPEC.domains.length);
    expect(screen.getByTestId("architecture-legend")).toBeInTheDocument();
    expect(screen.getByText("네트워크 권역")).toBeInTheDocument();

    for (const zone of ARCHITECTURE_SPEC.zones) {
      expect(screen.getByTestId(`zone-${zone.id}`)).toHaveAttribute("data-state", "active");
    }
  });

  it("highlights only relevant nodes and edges and dims others when switching domain tabs", () => {
    render(<ArchitectureApp spec={ARCHITECTURE_SPEC} />);

    fireEvent.click(screen.getByRole("tab", { name: "오늘의 코디·합성 AI" }));

    expect(screen.getByTestId("node-mac-inference-gateway")).toHaveAttribute(
      "data-state",
      "active",
    );
    expect(screen.getByTestId("node-langfuse-core")).toHaveAttribute("data-state", "active");
    expect(screen.getByTestId("node-kubeflow-kfp")).toHaveAttribute("data-state", "dimmed");
    expect(screen.getByTestId("node-tabellarius-cdc")).toHaveAttribute("data-state", "dimmed");

    expect(screen.getByTestId("edge-tworker-to-mac-ai")).toHaveAttribute("data-state", "active");
    expect(screen.getByTestId("edge-label-tworker-to-mac-ai")).toBeInTheDocument();
    expect(screen.getByTestId("edge-s3-to-kfp")).toHaveAttribute("data-state", "dimmed");
  });

  it("opens node detail panel on click with role and responsibilities only (no external links)", () => {
    render(<ArchitectureApp spec={ARCHITECTURE_SPEC} />);

    fireEvent.click(screen.getByTestId("node-commerce-api"));

    const dialog = screen.getByTestId("node-detail-panel");
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent("역할");
    expect(dialog).toHaveTextContent("주요 처리 내용");
    expect(dialog.querySelectorAll("a")).toHaveLength(0);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByTestId("node-detail-panel")).not.toBeInTheDocument();
  });

  it("supports neighbor navigation in detail panel and canvas zoom/flow controls", () => {
    render(<ArchitectureApp spec={ARCHITECTURE_SPEC} />);

    // Canvas controls render and toggle flow animation
    const controls = screen.getByTestId("canvas-controls");
    expect(controls).toBeInTheDocument();
    const flowBtn = screen.getByRole("button", { name: /흐름 ON/ });
    fireEvent.click(flowBtn);
    expect(screen.getByRole("button", { name: /흐름 OFF/ })).toBeInTheDocument();

    // Neighbor jump inside detail panel
    fireEvent.click(screen.getByTestId("node-commerce-web"));
    const dialog = screen.getByTestId("node-detail-panel");
    expect(dialog).toHaveTextContent("commerce-web");
    fireEvent.click(within(dialog).getByRole("button", { name: /Public API Ingress/ }));
    expect(screen.getByTestId("node-detail-panel")).toHaveTextContent("Public API Ingress");
  });

  it("defaults to light mode and toggles dark mode", () => {
    const { container } = render(<ArchitectureApp spec={ARCHITECTURE_SPEC} />);

    expect(container.firstChild).toHaveAttribute("data-theme", "light");

    fireEvent.click(screen.getByTestId("theme-toggle"));
    expect(container.firstChild).toHaveAttribute("data-theme", "dark");
  });
});
