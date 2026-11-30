// Printable English invoice (A4). "Download PDF" uses the browser's Save as PDF, so Persian names in
// an otherwise English document still render correctly with the bundled font.
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import type { ItemCategory } from "@prisma/client";
import { db } from "@/lib/db";
import { ADMIN_ROLES, branchScope, getCurrentUser } from "@/lib/auth";
import { formatMoneyEn, fullName } from "@/lib/format";
import { Logo } from "@/components/sidebar-frame";
import { PrintButton } from "./print-button";

export const metadata = { title: "Invoice | XPand" };

const categoryEn: Record<ItemCategory, string> = {
  RENT: "Membership / Rental",
  MEETING_ROOM: "Meeting Room",
  FOOD_DRINK: "Food & Drink",
  PRINT: "Printing",
  LATE_FEE: "Late Fee",
  OTHER: "Other",
};

const enDate = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tehran", day: "2-digit", month: "short", year: "numeric" });
const d = (x: Date | null) => (x ? enDate.format(x) : "—");
const hasPersian = (s: string) => /[؀-ۿ]/.test(s);

export default function InvoicePrintPage(props: PageProps<"/invoice/[id]">) {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-ink-3">Loading invoice…</div>}>
      <InvoiceSheet params={props.params} />
    </Suspense>
  );
}

async function InvoiceSheet({ params }: { params: PageProps<"/invoice/[id]">["params"] }) {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  const { id } = await params;
  const inv = await db.invoice.findUnique({
    where: { id },
    include: { branch: true, user: { include: { company: true } }, items: { orderBy: [{ category: "asc" }, { createdAt: "asc" }] } },
  });
  if (!inv) notFound();

  // Admins of the branch, the billed member, or the member's brand manager.
  const scope = branchScope(me);
  const isAdmin = ADMIN_ROLES.includes(me.role) && (!scope.branchId || scope.branchId === inv.branchId);
  const isOwner = inv.userId === me.id;
  const isBrandManager = me.role === "COMPANY_ADMIN" && !!me.companyId && me.companyId === inv.user.companyId;
  if (!isAdmin && !isOwner && !isBrandManager) notFound();
  if (inv.status === "DRAFT" && !isAdmin) notFound(); // members never see drafts

  const b = inv.branch;
  const stamp = { DRAFT: "DRAFT", CANCELLED: "CANCELLED", PAID: "PAID", OVERDUE: "OVERDUE" }[inv.status as string];
  const balanceDue = inv.previousBalance + inv.total - inv.paidAmount;
  const rial = (v: bigint) => `${formatMoneyEn(v)}`;

  return (
    <div dir="ltr" lang="en" className="min-h-dvh bg-canvas py-8 print:bg-white print:py-0">
      <style>{`@page { size: A4; margin: 0; } @media print { html, body { background: #fff; } }`}</style>

      <div className="mx-auto mb-4 flex w-[210mm] max-w-full items-center justify-between px-4 print:hidden">
        <span className="text-sm text-ink-2">
          Invoice {inv.status === "DRAFT" ? "(draft — not issued yet)" : inv.number}
        </span>
        <PrintButton />
      </div>

      <article className="relative mx-auto min-h-[297mm] w-[210mm] max-w-full overflow-hidden bg-white px-[16mm] py-[14mm] text-[12px] leading-relaxed text-ink shadow-card print:shadow-none">
        {stamp && (
          <div aria-hidden className={`pointer-events-none absolute top-[38%] left-1/2 -translate-x-1/2 -rotate-[18deg] rounded-xl border-[6px] px-8 py-2 text-[64px] font-black tracking-widest opacity-[0.09] ${stamp === "PAID" ? "border-success text-success" : stamp === "OVERDUE" ? "border-danger text-danger" : "border-ink text-ink"}`}>
            {stamp}
          </div>
        )}

        {/* Header */}
        <header className="flex items-start justify-between gap-6 border-b border-line pb-6">
          <div className="flex items-start gap-3">
            <Logo />
            <div>
              <div className="text-[18px] font-extrabold tracking-tight">XPand</div>
              <div className="text-ink-2">{b.nameEn ?? "XPand"}</div>
              {b.phone && <div className="text-ink-3">{b.phone}</div>}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[26px] leading-none font-black tracking-[0.12em] text-brand-600">INVOICE</div>
            <div className="mt-2 font-mono text-[13px] font-semibold">{inv.status === "DRAFT" ? "DRAFT" : inv.number}</div>
            <dl className="mt-2 grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 text-ink-2">
              <dt>Issue date</dt>
              <dd className="font-semibold text-ink">{d(inv.issueDate)}</dd>
              <dt>Due date</dt>
              <dd className={`font-semibold ${inv.status === "OVERDUE" ? "text-danger" : "text-ink"}`}>{d(inv.dueDate)}</dd>
            </dl>
          </div>
        </header>

        {/* Parties */}
        <section className="mt-6 grid grid-cols-2 gap-6">
          <div>
            <div className="mb-1 text-[10px] font-bold tracking-[0.14em] text-ink-3 uppercase">Bill to</div>
            <div className="text-[14px] font-bold">
              <bdi>{fullName(inv.user)}</bdi>
            </div>
            {inv.user.company && (
              <div className="text-ink-2">
                <bdi>{inv.user.company.legalName ?? inv.user.company.brandName}</bdi>
              </div>
            )}
            <div className="text-ink-3">{inv.user.mobile}</div>
          </div>
          <div>
            <div className="mb-1 text-[10px] font-bold tracking-[0.14em] text-ink-3 uppercase">Issued by</div>
            <div className="text-[14px] font-bold">{b.issuerName ?? "XPand"}</div>
            {b.address && (
              <div className="text-ink-2">
                <bdi>{b.address}</bdi>
              </div>
            )}
            <div className="mt-1 text-ink-3">
              Billing period: <span className="font-semibold text-ink-2">{d(inv.periodStart)} – {d(inv.periodEnd)}</span>
            </div>
          </div>
        </section>

        {/* Items */}
        <table className="mt-8 w-full border-collapse">
          <thead>
            <tr className="border-y border-line bg-subtle text-left text-[10px] font-bold tracking-[0.08em] text-ink-2 uppercase">
              <th className="px-2 py-2">Category</th>
              <th className="px-2 py-2">Item</th>
              <th className="px-2 py-2">Date</th>
              <th className="px-2 py-2 text-right">Qty</th>
              <th className="px-2 py-2">Description</th>
              <th className="px-2 py-2 text-right">Amount (IRR)</th>
            </tr>
          </thead>
          <tbody>
            {inv.items.map((it) => {
              const title = it.titleEn ?? (hasPersian(it.title) ? categoryEn[it.category] : it.title);
              const space = it.description?.split(" · ")[0];
              const desc =
                it.category === "RENT"
                  ? `${space && !hasPersian(space) ? `${space} · ` : ""}${d(inv.periodStart)} – ${d(inv.periodEnd)}`
                  : it.description && !hasPersian(it.description)
                    ? it.description
                    : "";
              return (
                <tr key={it.id} className="border-b border-line align-top">
                  <td className="px-2 py-2.5 text-ink-2">{categoryEn[it.category]}</td>
                  <td className="px-2 py-2.5 font-semibold">
                    {title}
                    {!it.taxable && <span className="block text-[10px] font-normal text-ink-3">VAT exempt</span>}
                  </td>
                  <td className="px-2 py-2.5 whitespace-nowrap text-ink-2">{d(it.date)}</td>
                  <td className="px-2 py-2.5 text-right tabular">{it.quantity}</td>
                  <td className="px-2 py-2.5 text-ink-2">{desc}</td>
                  <td className="px-2 py-2.5 text-right font-semibold tabular">{rial(it.amount)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Totals + balance */}
        <section className="mt-6 grid grid-cols-2 gap-8">
          <div className="rounded-xl border border-line p-4">
            <div className="mb-2 text-[10px] font-bold tracking-[0.14em] text-ink-3 uppercase">Account balance</div>
            <Line label="Previous balance" value={rial(inv.previousBalance)} />
            <Line label="This invoice" value={rial(inv.total)} />
            <Line label="Received" value={`− ${rial(inv.paidAmount)}`} />
            <div className="mt-2 border-t border-line pt-2">
              <Line label="Balance due" value={`${rial(balanceDue < 0n ? 0n : balanceDue)} IRR`} strong />
            </div>
          </div>
          <div>
            <Line label="Subtotal" value={rial(inv.subtotal)} />
            <Line label="Taxable amount" value={rial(inv.taxableAmount)} muted />
            <Line label={`VAT ${b.taxPercent}%`} value={rial(inv.taxAmount)} />
            {inv.lateFeeAmount > 0n && <Line label="Late fee" value={rial(inv.lateFeeAmount)} />}
            <div className="mt-2 flex items-baseline justify-between rounded-xl bg-brand-600 px-4 py-3 text-white">
              <span className="font-semibold">Total</span>
              <span className="text-[16px] font-extrabold tabular">{rial(inv.total)} IRR</span>
            </div>
          </div>
        </section>

        {/* Payment details */}
        <section className="mt-8 grid grid-cols-2 gap-8 border-t border-line pt-6">
          <div>
            <div className="mb-1 text-[10px] font-bold tracking-[0.14em] text-ink-3 uppercase">Payment details</div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5">
              <dt className="text-ink-3">Account name</dt>
              <dd className="font-semibold">{b.issuerName ?? "—"}</dd>
              {b.bankName && (
                <>
                  <dt className="text-ink-3">Bank</dt>
                  <dd>
                    <bdi>{b.bankName}</bdi>
                  </dd>
                </>
              )}
              <dt className="text-ink-3">Account no.</dt>
              <dd className="font-mono">{b.bankAccountNo ?? "—"}</dd>
              <dt className="text-ink-3">IBAN</dt>
              <dd className="font-mono">{b.iban ?? "—"}</dd>
            </dl>
            <p className="mt-2 text-[11px] text-ink-3">Please use the invoice number as the transfer reference.</p>
          </div>
          {b.invoiceNoticeEn && (
            <div className="rounded-xl bg-copper-soft p-4">
              <div className="mb-1 text-[10px] font-bold tracking-[0.14em] text-copper uppercase">Notice</div>
              <p className="text-ink-2">{b.invoiceNoticeEn}</p>
            </div>
          )}
        </section>

        <footer className="absolute inset-x-[16mm] bottom-[10mm] flex justify-between border-t border-line pt-3 text-[10px] text-ink-3">
          <span>{b.nameEn ?? "XPand"}</span>
          <span>Amounts in Iranian Rial (IRR). Thank you for working with XPand.</span>
        </footer>
      </article>
    </div>
  );
}

function Line({ label, value, strong, muted }: { label: string; value: string; strong?: boolean; muted?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-0.5">
      <span className={muted ? "text-ink-3" : "text-ink-2"}>{label}</span>
      <span className={`tabular ${strong ? "text-[14px] font-extrabold text-ink" : muted ? "text-ink-3" : "font-semibold text-ink"}`}>{value}</span>
    </div>
  );
}
