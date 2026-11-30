import type { InquiryResponseContext } from "@/lib/api/inquiries";
import { inquiryDate } from "@/lib/inquiries";

const sectionLabels = {
  ORDER: { title: "주문", missing: "문의에 연결된 주문이 없습니다." },
  DELIVERY: { title: "배송", missing: "확인할 수 있는 배송 기록이 없습니다." },
  COUPON: { title: "쿠폰", missing: "고객에게 발급된 쿠폰 기록이 없습니다." },
  ACCOUNT: { title: "고객 계정", missing: "고객 계정 기록을 찾지 못했습니다." },
} satisfies Record<InquiryResponseContext["sections"][number]["topic"], { title: string; missing: string }>;

export function InquiryResponseContextPanel({ context }: { context: InquiryResponseContext }) {
  return (
    <section aria-label="대응에 필요한 정보" className="mt-4 rounded-control border border-border-subtle bg-surface-subtle p-4">
      <h4 className="text-sm font-bold">대응에 필요한 정보</h4>
      <div className="mt-2" aria-live="polite">
        {context.status === "PENDING" && (
          <p className="text-sm text-content-secondary">
            {context.retry_at ? `${inquiryDate(context.retry_at)} 이후 다시 조회합니다.` : "새 고객 메시지에서 확인할 정보를 찾고 있습니다."}
          </p>
        )}
        {context.status === "UNAVAILABLE" && (
          <p className="text-sm text-content-secondary">대응 정보를 불러오지 못했습니다. 문의 원문은 계속 확인할 수 있습니다.</p>
        )}
        {context.status === "READY" && context.sections.length === 0 && (
          <p className="text-sm text-content-secondary">이 메시지에서 추가로 조회할 항목이 없습니다.</p>
        )}
        {context.status === "READY" && context.sections.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-2">
            {context.sections.map((section) => {
              const label = sectionLabels[section.topic];
              return (
                <section key={section.topic} className="min-w-0 rounded-control border border-border-subtle bg-surface-raised p-3">
                  <h5 className="text-xs font-bold text-content-primary">{label.title}</h5>
                  {section.status === "READY" ? (
                    <dl className="mt-2 space-y-2 text-xs">
                      {section.rows.map((row, index) => (
                        <div key={`${row.label}-${index}`} className="break-words">
                          <dt className="text-content-secondary">{row.label}</dt>
                          <dd className="mt-0.5 font-semibold">{row.value || "—"}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="mt-2 text-xs text-content-secondary">{section.status === "MISSING" ? label.missing : "기록을 불러오지 못했습니다."}</p>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
