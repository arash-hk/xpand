import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { fa } from "@/components/ui";

export const PAGE_SIZE = 50;

export function pageFrom(v: string | string[] | undefined): number {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

/** 1 … 4 5 6 … 13 — always the first, last and two around the current page. */
export function pageList(page: number, pages: number): (number | "gap")[] {
  const set = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages));
  const sorted = [...set].sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push("gap");
    out.push(p);
  });
  return out;
}

/** Numbered pagination that keeps the other query params. */
export function Pager({ page, total, params, base, label = "مورد" }: { page: number; total: number; params: Record<string, string | undefined>; base: string; label?: string }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = total ? (page - 1) * PAGE_SIZE + 1 : 0;
  const to = Math.min(total, page * PAGE_SIZE);
  const href = (p: number) => {
    const q = new URLSearchParams(Object.entries({ ...params, page: p > 1 ? String(p) : undefined }).filter((e): e is [string, string] => !!e[1]));
    const s = q.toString();
    return s ? `${base}?${s}` : base;
  };
  const navCls = "inline-flex h-9 items-center gap-1 rounded-[10px] border border-line bg-surface px-3 text-[13px] font-medium text-ink-2 hover:bg-subtle";
  const off = "pointer-events-none opacity-40";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3.5 text-[13px]">
      <p className="text-ink-3">
        نمایش <b className="font-semibold text-ink tabular">{fa(from)}–{fa(to)}</b> از <b className="font-semibold text-ink tabular">{fa(total)}</b> {label}
      </p>
      {pages > 1 && (
        <nav aria-label="صفحه‌بندی" className="flex items-center gap-1">
          <Link href={href(page - 1)} aria-disabled={page === 1} className={`${navCls} ${page === 1 ? off : ""}`}>
            <ChevronRight className="size-4" /> قبلی
          </Link>
          {pageList(page, pages).map((p, i) =>
            p === "gap" ? (
              <span key={`g${i}`} className="px-1 text-ink-3">
                …
              </span>
            ) : (
              <Link
                key={p}
                href={href(p)}
                aria-current={p === page ? "page" : undefined}
                className={`inline-flex size-9 items-center justify-center rounded-[10px] font-medium tabular ${p === page ? "bg-brand-600 font-semibold text-white" : "text-ink-2 hover:bg-canvas"}`}
              >
                {fa(p)}
              </Link>
            ),
          )}
          <Link href={href(page + 1)} aria-disabled={page === pages} className={`${navCls} ${page === pages ? off : ""}`}>
            بعدی <ChevronLeft className="size-4" />
          </Link>
        </nav>
      )}
    </div>
  );
}
