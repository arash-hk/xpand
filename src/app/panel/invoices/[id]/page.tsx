import { Suspense } from "react";
import { notFound } from "next/navigation";
import { CreditCard, FileDown, Landmark } from "lucide-react";
import { db } from "@/lib/db";
import { requireMember } from "@/lib/auth";
import { formatJalali, formatMoney } from "@/lib/format";
import { jalaliMonthLabel, jalaliMonthOf } from "@/lib/jalali";
import { gatewayMaxRial } from "@/lib/gateway";
import { ActionForm } from "@/components/action-form";
import { MoneyInput } from "@/components/admin-fields";
import { Card, PageHeader, buttonCls } from "@/components/ui";
import { FormSkeleton } from "@/components/skeleton";
import { InvoiceStatusBadge } from "@/app/admin/invoices/status";
import { PaymentFields } from "@/app/admin/payments/payment-fields";
import { payOnlineAction, reportTransferAction } from "../../actions";

export default function PayInvoicePage(props: PageProps<"/panel/invoices/[id]">) {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <Pay params={props.params} />
    </Suspense>
  );
}

async function Pay({ params }: { params: PageProps<"/panel/invoices/[id]">["params"] }) {
  const me = await requireMember();
  const { id } = await params;
  const inv = await db.invoice.findFirst({ where: { id, userId: me.id, status: { notIn: ["DRAFT", "CANCELLED"] } }, include: { branch: true, payments: { include: { payment: true } } } });
  if (!inv) notFound();
  const remaining = inv.total - inv.paidAmount;
  const pending = inv.payments.filter((a) => a.payment.status === "PENDING" && a.payment.method !== "GATEWAY");
  const max = gatewayMaxRial();
  const onlineDefault = remaining < max ? remaining : max;

  return (
    <>
      <PageHeader
        title={`فاکتور ${jalaliMonthLabel(...jalaliMonthOf(inv.periodStart))}`}
        crumbs={[{ href: "/panel/invoices", label: "فاکتورها" }]}
        sub={
          <span className="flex flex-wrap items-center gap-2">
            <InvoiceStatusBadge status={inv.status} />
            <span dir="ltr">{inv.number}</span>
            {inv.dueDate && <span>سررسید {formatJalali(inv.dueDate)}</span>}
          </span>
        }
        action={
          <a href={`/invoice/${inv.id}`} target="_blank" rel="noopener" className={buttonCls("secondary")}>
            <FileDown /> PDF فاکتور
          </a>
        }
      />

      <Card className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs text-ink-3">مانده‌ی این فاکتور</div>
          <div className={`mt-1 text-3xl font-extrabold tabular ${remaining > 0n ? "text-ink" : "text-success"}`}>{remaining > 0n ? formatMoney(remaining) : "پرداخت‌شده"}</div>
        </div>
        <div className="text-xs text-ink-3">
          جمع کل {formatMoney(inv.total)} · پرداخت‌شده {formatMoney(inv.paidAmount)}
        </div>
      </Card>

      {pending.length > 0 && (
        <p className="mb-6 rounded-control bg-warning-bg px-4 py-3 text-sm text-warning">
          {pending.length.toLocaleString("fa-IR")} رسید برای این فاکتور در انتظار تأیید ادمین است. تا تأیید، جریمه‌ی دیرکرد اضافه نمی‌شود.
        </p>
      )}

      {remaining > 0n && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="mb-1 flex items-center gap-2 text-base font-bold text-ink">
              <CreditCard className="size-5 text-brand-600" /> پرداخت آنلاین
            </h2>
            <p className="mb-4 text-xs text-ink-3">
              با کارت بانکی. سقف هر تراکنش {formatMoney(max)} است؛ مبلغ بیشتر را در چند مرحله پرداخت کنید یا حواله بزنید.
            </p>
            <ActionForm action={payOnlineAction.bind(null, inv.id)} submitLabel="رفتن به درگاه" className="grid gap-4">
              <MoneyInput label="مبلغ" name="amount" rial={onlineDefault} />
            </ActionForm>
          </Card>
          <Card>
            <h2 className="mb-1 flex items-center gap-2 text-base font-bold text-ink">
              <Landmark className="size-5 text-brand-600" /> اعلام حواله یا کارت به کارت
            </h2>
            <p className="mb-4 text-xs text-ink-3">
              به حساب {inv.branch.issuerName ?? "اکسپند"}
              {inv.branch.iban && (
                <>
                  {" "}
                  · شبا <span dir="ltr" className="font-mono">{inv.branch.iban}</span>
                </>
              )}
              . بعد از واریز، رسید را اینجا بارگذاری کنید.
            </p>
            <ActionForm action={reportTransferAction.bind(null, inv.id)} submitLabel="ثبت رسید" className="grid gap-4 sm:grid-cols-2">
              <PaymentFields defaultAmount={remaining} receiptRequired />
            </ActionForm>
          </Card>
        </div>
      )}
    </>
  );
}
