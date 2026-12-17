

import { Button } from "@/components/ui/button";
import { SafeImage } from "@/components/safe-image";
import type { OutfitLook, OutfitSlotKind } from "@/lib/today-outfit";
import { outfitProductAnchorID } from "@/lib/today-outfit";
import { formatPrice } from "@/lib/utils";

const slotPositions: Record<OutfitSlotKind, string> = {
  head: "left-2 top-16 sm:left-6 sm:top-16",
  accessory: "right-2 top-16 sm:right-6 sm:top-16",
  outer: "left-1 top-44 sm:left-3 sm:top-44",
  bag: "right-1 top-44 sm:right-3 sm:top-44",
  top: "left-2 bottom-28 sm:left-6 sm:bottom-28",
  bottom: "right-2 bottom-28 sm:right-6 sm:bottom-28",
  shoes: "bottom-4 left-1/2 -translate-x-1/2",
};

export function EquipmentLook({
  look,
  position,
  active,
  onProductSelect,
}: {
  look: OutfitLook;
  position: number;
  active: boolean;
  onProductSelect: (productID: number) => void;
}) {
  const disclosureID = `outfit-${look.id}-image-disclosure`;

  return (
    <article className="w-full shrink-0 overflow-hidden rounded-feature border border-action-primary/25 bg-surface-raised">
      <div data-testid="outfit-image-stage" className="relative isolate min-h-[650px] overflow-hidden bg-[radial-gradient(circle_at_50%_42%,#fff_0_22%,#fff1f2_23%_51%,#f8fafc_72%)] px-2 pt-4 sm:min-h-[560px] sm:px-4">
        <div className="relative z-10 text-center">
          <p className="text-xs font-bold tracking-normal text-action-primary">코디 {String(position).padStart(2, "0")} · 날씨에 맞는 스타일</p>
        </div>

        {/* 슬라이드가 움직일 때 그림에 별도 transform을 만들지 않고 높이의 47% 지점에 맞춘다. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 bottom-[6%] -z-10 grid grid-cols-1 place-items-center">
          <div className="col-start-1 row-start-1 h-72 w-72 rounded-full border border-dashed border-action-primary/35 shadow-[0_0_0_34px_rgba(255,228,230,0.28)] sm:h-80 sm:w-80" />
          <div className="relative col-start-1 row-start-1 h-[400px] w-[300px] rounded-feature bg-surface-subtle shadow-float sm:h-[440px] sm:w-[330px]">
            <SafeImage
              src={look.image_url}
              alt="오늘의 AI 코디 연출 이미지"
              aria-describedby={disclosureID}
              fill
              unoptimized
              sizes="(max-width: 640px) 300px, 330px"
              className="rounded-feature object-cover"
            />
          </div>
        </div>

        {look.items.map((item) => (
          <Button variant="ghost"
            key={item.slot}
            type="button"
            tabIndex={active ? 0 : -1}
            aria-controls={outfitProductAnchorID(look.id, item.product.id)}
            aria-label={`${item.slot_label} ${item.product.name}, 상품 목록에서 보기`}
            className={`absolute z-10 grid min-h-16 w-[42%] max-w-44 grid-cols-[42px_minmax(0,1fr)] items-center gap-2 rounded-surface border border-border-subtle bg-surface-raised p-2 text-left shadow-card transition hover:border-action-primary hover:shadow-float focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:grid-cols-[50px_minmax(0,1fr)] ${slotPositions[item.slot]}`}
            onClick={() => onProductSelect(item.product.id)}
          >
            <span className="relative block h-10 w-10 overflow-hidden rounded-xl bg-surface-subtle sm:h-12 sm:w-12" aria-hidden="true">
              <SafeImage src={item.product.image_url} alt="" fill sizes="48px" className="object-cover" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-bold uppercase tracking-wide text-action-primary">{item.slot_label}</span>
              <strong className="mt-0.5 block truncate text-xs leading-4 sm:text-xs">{item.product.name}</strong>
              <span className="block text-xs text-content-secondary sm:text-xs">{formatPrice(item.product.discount_price || item.product.base_price)}</span>
            </span>
          </Button>
        ))}
      </div>
      <p id={disclosureID} className="px-3 py-2 text-center text-xs text-content-secondary">
        {look.image_disclosure}
      </p>
    </article>
  );
}
