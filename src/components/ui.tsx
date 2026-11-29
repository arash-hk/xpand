// Shared, server-safe UI pieces. Keep styling here so pages stay short and consistent.
import Link from "next/link";
import type { ReactNode } from "react";
import { FieldError } from "@/components/action-form";
import { btnCls, btnGhostCls } from "@/components/styles";

export { inputCls, btnCls, btnGhostCls } from "@/components/styles";

export function PageHeader({ title, sub, action }: { title: string; sub?: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold text-brand-700">{title}</h1>
        {sub && <p className="mt-1 text-sm text-brand-500">{sub}</p>}
      </div>
      {action}
    </header>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-brand-100 bg-white p-4 shadow-sm ${className}`}>{children}</section>;
}

export function LinkButton({ href, children, ghost }: { href: string; children: ReactNode; ghost?: boolean }) {
  return (
    <Link href={href} className={ghost ? btnGhostCls : btnCls}>
      {children}
    </Link>
  );
}

const tones = {
  green: "bg-emerald-50 text-emerald-700",
  red: "bg-red-50 text-red-700",
  amber: "bg-amber-50 text-amber-800",
  gray: "bg-stone-100 text-stone-600",
  brand: "bg-brand-50 text-brand-700",
};
export function Badge({ tone = "gray", children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs ${tones[tone]}`}>{children}</span>;
}

/** Label + input + hint; the error under it comes from the surrounding <ActionForm>. */
export function Field({ label, name, hint, children, wide }: { label: string; name: string; hint?: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`block text-sm ${wide ? "sm:col-span-2" : ""}`} htmlFor={name}>
      <span className="mb-1 block text-brand-600">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-brand-400">{hint}</span>}
      <FieldError name={name} />
    </label>
  );
}

export function Table({ head, children, empty }: { head: string[]; children: ReactNode; empty?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm [&_td[dir=ltr]]:text-right">
        <thead className="text-right text-brand-500">
          <tr>
            {head.map((h) => (
              <th key={h} className="py-2 font-normal">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
      {empty && <p className="py-6 text-center text-sm text-brand-400">موردی پیدا نشد.</p>}
    </div>
  );
}

export function Loading() {
  return <div className="p-6 text-sm text-brand-400">در حال بارگذاری…</div>;
}

export const fa = (n: number) => n.toLocaleString("fa-IR");
