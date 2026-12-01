// Shared, server-safe UI kit. Visual source of truth: Figma file "XPand — UI direction".
import Link from "next/link";
import type { ReactNode } from "react";
import { Inbox } from "lucide-react";
import { FieldError } from "@/components/action-form";
import { buttonCls } from "@/components/styles";
import { TableSkeleton } from "@/components/skeleton";

export { inputCls, btnCls, btnGhostCls, buttonCls } from "@/components/styles";

export const fa = (n: number) => n.toLocaleString("fa-IR");

/** Page title with optional breadcrumb, subtitle and actions (actions sit on the left in RTL). */
export function PageHeader({ title, sub, action, crumbs }: { title: string; sub?: ReactNode; action?: ReactNode; crumbs?: { href: string; label: string }[] }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {crumbs && (
          <nav aria-label="مسیر" className="mb-2 flex flex-wrap items-center gap-1.5 text-xs text-ink-3">
            {crumbs.map((c) => (
              <span key={c.href} className="flex items-center gap-1.5">
                <Link href={c.href} className="hover:text-ink">
                  {c.label}
                </Link>
                <span aria-hidden>/</span>
              </span>
            ))}
            <span className="text-ink-2">{title}</span>
          </nav>
        )}
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-[28px]">{title}</h1>
        {sub && <div className="mt-1 text-sm text-ink-2">{sub}</div>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </header>
  );
}

export function Card({ children, className = "", flush }: { children: ReactNode; className?: string; flush?: boolean }) {
  return <section className={`rounded-card border border-line bg-surface shadow-card ${flush ? "overflow-hidden" : "p-5"} ${className}`}>{children}</section>;
}

export function CardTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="text-base font-bold text-ink">{children}</h2>
      {action}
    </div>
  );
}

export function LinkButton({ href, children, ghost, variant, size, icon }: { href: string; children: ReactNode; ghost?: boolean; variant?: "primary" | "secondary" | "ghost"; size?: "sm" | "md"; icon?: ReactNode }) {
  return (
    <Link href={href} className={buttonCls(variant ?? (ghost ? "secondary" : "primary"), size)}>
      {icon}
      {children}
    </Link>
  );
}

const tones = {
  green: "bg-success-bg text-success",
  red: "bg-danger-bg text-danger",
  amber: "bg-warning-bg text-warning",
  gray: "bg-canvas text-ink-2",
  brand: "bg-brand-50 text-brand-600",
  copper: "bg-copper-soft text-copper",
};
export type Tone = keyof typeof tones;

export function Badge({ tone = "gray", children, dot = true }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${tones[tone]}`}>
      {dot && <span aria-hidden className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

/** Latin code such as "Unit 01" in a small outlined chip. */
export function Code({ children }: { children: ReactNode }) {
  return (
    <span dir="ltr" className="inline-block rounded-lg border border-line bg-canvas px-2 py-0.5 font-mono text-xs whitespace-nowrap text-ink-2">
      {children}
    </span>
  );
}

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  const parts = name.trim().split(/\s+/);
  const initials = (parts[0]?.[0] ?? "") + (parts.length > 1 ? "‌" + parts[parts.length - 1][0] : "");
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full bg-copper-soft font-bold text-brand-600 ${size === "sm" ? "size-7 text-[11px]" : "size-9 text-[13px]"}`}>
      {initials}
    </span>
  );
}

/** Label + input + hint; the error under it comes from the surrounding <ActionForm>. */
export function Field({ label, name, hint, children, wide }: { label: string; name: string; hint?: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`block text-sm ${wide ? "sm:col-span-2" : ""}`} htmlFor={name}>
      <span className="mb-1.5 block font-medium text-ink-2">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-ink-3">{hint}</span>}
      <FieldError name={name} />
    </label>
  );
}

export function StatCard({ label, value, unit, note, noteTone = "gray", icon, href, iconTone = "brand" }: { label: string; value: string; unit?: string; note?: string; noteTone?: Tone; icon: ReactNode; href?: string; iconTone?: Tone }) {
  const body = (
    <>
      <div className="flex items-center gap-2">
        <span className={`inline-flex size-9 items-center justify-center rounded-[10px] [&_svg]:size-[18px] ${tones[iconTone]}`}>{icon}</span>
        <span className="text-[13px] font-medium text-ink-2">{label}</span>
        {note && (
          <span className="ms-auto">
            <Badge tone={noteTone} dot={false}>
              {note}
            </Badge>
          </span>
        )}
      </div>
      <div className="mt-4 flex items-baseline gap-1.5">
        <span className="tabular text-[30px] leading-none font-extrabold text-ink">{value}</span>
        {unit && <span className="text-[13px] font-medium text-ink-3">{unit}</span>}
      </div>
    </>
  );
  const cls = "block rounded-card border border-line bg-surface p-5 shadow-card";
  return href ? (
    <Link href={href} className={`${cls} transition hover:-translate-y-0.5 hover:border-line-strong`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Data table. Rows are plain <tr>/<td>; spacing, borders and hover come from here. */
export function Table({ head, children, empty, emptyText, minWidth = 640 }: { head: ReactNode[]; children: ReactNode; empty?: boolean; emptyText?: string; minWidth?: number }) {
  return (
    <div className="no-scrollbar overflow-x-auto">
      <table
        style={{ minWidth }}
        className="w-full text-sm [&_td]:px-4 [&_td]:py-3.5 [&_td]:align-middle [&_td:first-child]:ps-5 [&_td:last-child]:pe-5 [&_td[dir=ltr]]:text-right [&_tbody_tr]:border-t [&_tbody_tr]:border-line [&_tbody_tr]:transition-colors [&_tbody_tr:hover]:bg-subtle"
      >
        <thead className="bg-subtle text-right text-xs text-ink-2">
          <tr className="border-t border-line">
            {head.map((h, i) => (
              <th key={i} className="px-4 py-3 font-semibold whitespace-nowrap first:ps-5 last:pe-5">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
      {empty && <EmptyState text={emptyText} />}
    </div>
  );
}

export function EmptyState({ text = "موردی پیدا نشد.", action }: { text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-canvas text-ink-3">
        <Inbox className="size-6" />
      </span>
      <p className="text-sm text-ink-2">{text}</p>
      {action}
    </div>
  );
}

/** Toolbar row above a flush table: filters/search on one side, tabs on the other. */
export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-3 p-4">{children}</div>;
}

/** Fallback for a page's data area; pages with a known shape pass their own skeleton. */
export function Loading() {
  return <TableSkeleton />;
}
