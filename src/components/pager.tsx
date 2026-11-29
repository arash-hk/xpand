import Link from "next/link";
import { fa } from "@/components/ui";

export const PAGE_SIZE = 50;

export function pageFrom(v: string | string[] | undefined): number {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

/** Prev/next links that keep the other query params. */
export function Pager({ page, total, params, base }: { page: number; total: number; params: Record<string, string | undefined>; base: string }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (pages === 1) return null;
  const href = (p: number) => {
    const q = new URLSearchParams(Object.entries({ ...params, page: String(p) }).filter((e): e is [string, string] => !!e[1]));
    return `${base}?${q}`;
  };
  return (
    <div className="mt-4 flex items-center justify-between text-sm text-brand-600">
      <span>
        صفحه {fa(page)} از {fa(pages)} · {fa(total)} مورد
      </span>
      <div className="flex gap-3">
        {page > 1 && <Link href={href(page - 1)} className="hover:underline">قبلی</Link>}
        {page < pages && <Link href={href(page + 1)} className="hover:underline">بعدی</Link>}
      </div>
    </div>
  );
}

export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
