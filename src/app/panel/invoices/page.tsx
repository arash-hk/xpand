import { Suspense } from "react";
import Link from "next/link";
import { CircleAlert, CircleCheck, FileDown } from "lucide-react";
import { db } from "@/lib/db";
import { requireMember } from "@/lib/auth";
import { formatJalali, formatMoney, fullName } from "@/lib/format";
import { jalaliMonthLabel, jalaliMonthOf } from "@/lib/jalali";
import { Card, Code, EmptyState, PageHeader, Table, buttonCls } from "@/components/ui";
import { TableSkeleton } from "@/components/skeleton";
import { one } from "@/components/pager";
import { ExportForm } from "@/components/export-form";
import { InvoiceStatusBadge } from "@/app/admin/invoices/status";
import { PaymentStatusBadge, methodLabel } from "@/app/admin/payments/labels";

export default function MyInvoicesPage(props: PageProps<"/panel/invoices">) {
  return (
    <>
      <PageHeader title="فاکتورها و پرداخت" sub="فاکتورهای صادرشده، پرداخت آنلاین یا اعلام حواله." />
      <Suspense fallback={<TableSkeleton rows={5} />}>
        <Invoices searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function Invoices({ searchParams }: { searchParams: PageProps<"/panel/invoices">["searchParams"] }) {
  const me = await requireMember();
  const pay = one((await searchParams).pay);
  const isManager = me.role === "COMPANY_ADMIN" && !!me.companyId;
  const [mine, brand, payments] = await Promise.all([
    db.invoice.findMany({ where: { userId: me.id, status: { notIn: ["DRAFT", "CANCELLED"] } }, orderBy: { periodStart: "desc" }, take: 24 }),
    isManager
      ? db.invoice.findMany({ where: { user: { companyId: me.companyId }, userId: { not: me.id }, status: { notIn: ["DRAFT", "CANCELLED"] } }, include: { user: true }, orderBy: { periodStart: "desc" }, take: 50 })
      : Promise.resolve([]),
    db.payment.findMany({ where: { userId: me.id }, orderBy: { createdAt: "desc" }, take: 10 }),
  ]);
  const open = mine.filter((i) => ["SENT", "PARTIALLY_PAID", "OVERDUE"].includes(i.status));
  const due = open.reduce((s, i) => s + (i.total - i.paidAmount), 0n);

  const row = (i: (typeof mine)[number], who?: string) => (
    <tr key={i.id}>
      <td className="font-medium text-ink">{jalaliMonthLabel(...jalaliMonthOf(i.periodStart))}</td>
      {who !== undefined && <td className="text-ink-2">{who}</td>}
      <td>
        <Code>{i.number}</Code>
      </td>
      <td className="tabular">{formatMoney(i.total)}</td>
      <td className={`tabular ${i.total - i.paidAmount > 0n ? "font-semibold text-danger" : "text-ink-3"}`}>{formatMoney(i.total - i.paidAmount)}</td>
      <td className="tabular text-ink-2">{i.dueDate ? formatJalali(i.dueDate) : "—"}</td>
      <td>
        <InvoiceStatusBadge status={i.status} />
      </td>
      <td>
        <div className="flex justify-end gap-1.5">
          <a href={`/invoice/${i.id}`} target="_blank" rel="noopener" className={buttonCls("ghost", "sm")} title="PDF">
            <FileDown /> PDF
          </a>
          {who === undefined && i.total - i.paidAmount > 0n && (
            <Link href={`/panel/invoices/${i.id}`} className={buttonCls("primary", "sm")}>
              پرداخت
            </Link>
          )}
        </div>
      </td>
    </tr>
  );

  return (
    <>
      {pay === "ok" && (
        <p role="status" className="mb-4 flex items-center gap-2 rounded-control bg-success-bg px-4 py-3 text-sm text-success">
          <CircleCheck className="size-4" /> پرداخت با موفقیت انجام شد و فاکتور به‌روز شد.
        </p>
      )}
      {(pay === "failed" || pay === "error") && (
        <p role="alert" className="mb-4 flex items-center gap-2 rounded-control bg-danger-bg px-4 py-3 text-sm text-danger">
          <CircleAlert className="size-4" /> پرداخت انجام نشد. اگر مبلغی کسر شده، طبق قوانین بانک تا ۷۲ ساعت برمی‌گردد.
        </p>
      )}

      <Card className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs text-ink-3">مانده‌ی قابل پرداخت</div>
          <div className={`mt-1 text-2xl font-extrabold tabular ${due > 0n ? "text-danger" : "text-success"}`}>{due > 0n ? formatMoney(due) : "تسویه"}</div>
        </div>
        {open[0] && (
          <Link href={`/panel/invoices/${open[open.length - 1].id}`} className={buttonCls("primary")}>
            پرداخت قدیمی‌ترین فاکتور
          </Link>
        )}
      </Card>

      <Card flush>
        <h2 className="px-5 pt-5 pb-4 text-base font-bold text-ink">فاکتورهای من</h2>
        {mine.length ? (
          <Table head={["دوره", "شماره", "جمع کل", "مانده", "سررسید", "وضعیت", ""]} minWidth={760}>
            {mine.map((i) => row(i))}
          </Table>
        ) : (
          <EmptyState text="هنوز فاکتوری برایتان صادر نشده." />
        )}
      </Card>

      {isManager && (
        <Card flush className="mt-6">
          <h2 className="px-5 pt-5 pb-4 text-base font-bold text-ink">فاکتورهای اعضای برند</h2>
          {brand.length ? (
            <Table head={["دوره", "عضو", "شماره", "جمع کل", "مانده", "سررسید", "وضعیت", ""]} minWidth={860}>
              {brand.map((i) => row(i, fullName(i.user)))}
            </Table>
          ) : (
            <EmptyState text="اعضای برند فاکتوری ندارند." />
          )}
        </Card>
      )}

      {payments.length > 0 && (
        <Card flush className="mt-6">
          <h2 className="px-5 pt-5 pb-3 text-base font-bold text-ink">پرداخت‌های من</h2>
          <ExportForm kind="payments" />
          <Table head={["تاریخ", "مبلغ", "روش", "وضعیت"]} minWidth={520}>
            {payments.map((p) => (
              <tr key={p.id}>
                <td className="tabular text-ink-2">{formatJalali(p.paidAt)}</td>
                <td className="tabular font-semibold">{formatMoney(p.amount)}</td>
                <td className="text-ink-2">{methodLabel[p.method]}</td>
                <td>
                  <PaymentStatusBadge status={p.status} />
                  {p.rejectReason && <span className="mt-0.5 block text-[11px] text-ink-3">{p.rejectReason}</span>}
                </td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
    </>
  );
}
