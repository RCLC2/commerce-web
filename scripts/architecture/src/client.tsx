import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ArchitectureApp } from "./components/ArchitectureApp";
import { ARCHITECTURE_SPEC } from "./data/architecture-data";

const mount = document.getElementById("root");
if (mount) {
  createRoot(mount).render(
    <StrictMode>
      <ArchitectureApp spec={ARCHITECTURE_SPEC} />
    </StrictMode>,
  );
}
