import type { ThemeMode } from "../lib/theme";
import type { DomainId, DomainTab } from "../types";

interface DomainTabsProps {
  domains: DomainTab[];
  selectedDomain: DomainId;
  theme: ThemeMode;
  onSelect: (domainId: DomainId) => void;
}

export function DomainTabs({ domains, selectedDomain, theme, onSelect }: DomainTabsProps) {
  const isLight = theme === "light";

  return (
    <div
      className="flex flex-wrap items-center gap-2"
      role="tablist"
      aria-label="도메인별 아키텍처 흐름 선택"
    >
      {domains.map((domain) => {
        const isActive = domain.id === selectedDomain;
        return (
          <button
            key={domain.id}
            type="button"
            role="tab"
            id={`tab-${domain.id}`}
            aria-selected={isActive}
            onClick={() => onSelect(domain.id)}
            className={[
              "rounded-[8px] px-3 py-2 text-[14px] font-bold tracking-[-0.01em] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF] focus-visible:ring-offset-2",
              isActive
                ? "bg-[#0066FF] text-white"
                : isLight
                  ? "bg-white text-[#4E5968] hover:bg-[#EBF3FF] hover:text-[#004EC4]"
                  : "bg-[#222630] text-[#B8C0CC] hover:bg-[#2B3140] hover:text-white",
            ].join(" ")}
            style={isActive ? { boxShadow: "var(--shadow-card)" } : undefined}
          >
            {domain.label}
          </button>
        );
      })}
    </div>
  );
}
