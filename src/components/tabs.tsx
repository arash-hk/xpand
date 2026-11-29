// Segmented filter tabs driven by a URL param (server component: each tab is a link).
import Link from "next/link";
import { fa } from "@/components/ui";

export function LinkTabs({ items, active, param, base, keep = {} }: { items: { value: string; label: string; count?: number }[]; active: string; param: string; base: string; keep?: Record<string, string | undefined> }) {
  const href = (value: string) => {
    const q = new URLSearchParams(Object.entries({ ...keep, [param]: value }).filter((e): e is [string, string] => !!e[1]));
    return `${base}?${q}`;
  };
  return (
    <nav aria-label="فیلتر" className="flex gap-0.5 overflow-x-auto rounded-xl bg-canvas p-1">
      {items.map((t) => {
        const on = t.value === active;
        return (
          <Link
            key={t.value}
            href={href(t.value)}
            aria-current={on ? "page" : undefined}
            className={`flex items-center gap-1.5 rounded-[9px] px-3 py-1.5 text-[13px] whitespace-nowrap transition ${on ? "bg-surface font-semibold text-ink shadow-tab" : "font-medium text-ink-2 hover:text-ink"}`}
          >
            {t.label}
            {t.count != null && <span className={`text-[11px] font-semibold tabular ${on ? "text-brand-600" : "text-ink-3"}`}>{fa(t.count)}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
