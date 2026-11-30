import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { formatGregorian, formatJalali, formatMobile, formatMoney, fullName } from "@/lib/format";
import { jalaliMonthLabel, jalaliMonthOf } from "@/lib/jalali";
import { ActionForm } from "@/components/action-form";
import { Choice, Input, MoneyInput, Select } from "@/components/admin-fields";
import { Avatar, Badge, Card, PageHeader, Table, buttonCls, fa } from "@/components/ui";
import { FileDown } from "lucide-react";
import { FormSkeleton } from "@/components/skeleton";
import { addItemAction } from "../actions";
import { recordPaymentAction } from "@/app/admin/payments/actions";
import { PaymentFields } from "@/app/admin/payments/payment-fields";
import { InvoiceStatusBadge, categoryLabel } from "../status";
import { ApproveButton, RemoveItemButton, VoidForm, WaiveForm } from "./invoice-ui";


const actionLabel: Record<string, string> = {
  "invoice.generate": "ساخت پیش‌نویس",
  "invoice.approve": "تأیید و صدور",
  "invoice.void": "ابطال",
  "invoice.reissue": "ابطال برای اصلاح",
  "invoice.item.add": "افزودن آیتم",
  "invoice.item.remove": "حذف آیتم",
  "invoice.overdue": "معوق شد",
  "latefee.apply": "به‌روزرسانی جریمه",
  "latefee.waive": "بخشش جریمه",
};

export default function InvoicePage(props: PageProps<"/admin/invoices/[id]">) {
  return (
    <Suspense fallback={<FormSkeleton fields={8} />}>
      <Invoice params={props.params} />
    </Suspense>
  );
}

async function Invoice({ params }: { params: PageProps<"/admin/invoices/[id]">["params"] }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const inv = await db.invoice.findFirst({
    where: { id, ...branchScope(admin) },
    include: { user: { include: { company: true } }, branch: true, items: { orderBy: [{ category: "asc" }, { createdAt: "asc" }] }, payments: { include: { payment: true } } },
  });
  if (!inv) notFound();
  const [catalog, history] = await Promise.all([
    db.catalogItem.findMany({ where: { branchId: inv.branchId, active: true }, orderBy: [{ category: "asc" }, { title: "asc" }] }),
    db.auditLog.findMany({ where: { entity: "Invoice", entityId: inv.id }, include: { user: true }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  const isDraft = inv.status === "DRAFT";
  const remaining = inv.total - inv.paidAmount;
  const period = jalaliMonthLabel(...jalaliMonthOf(inv.periodStart));
  const canFix = !isDraft && inv.status !== "CANCELLED" && inv.paidAmount === 0n;

  return (
    <>
      <PageHeader
        title={isDraft ? `پیش‌نویس فاکتور ${period}` : `فاکتور ${inv.number}`}
        crumbs={[{ href: `/admin/invoices?status=${isDraft ? "draft" : "all"}`, label: "فاکتورها" }]}
        sub={
          <span className="flex flex-wrap items-center gap-2">
            <InvoiceStatusBadge status={inv.status} />
            <span>
              {inv.branch.name} · دوره‌ی {period}
            </span>
          </span>
        }
        action={
          <>
            <a href={`/invoice/${inv.id}`} target="_blank" rel="noopener" className={buttonCls("secondary")}>
              <FileDown /> PDF فاکتور
            </a>
            {canFix && <VoidForm id={inv.id} />}
            {isDraft && <ApproveButton id={inv.id} />}
          </>
        }
      />

      {inv.notes && <p className="mb-4 rounded-control border border-dashed border-line-strong bg-subtle px-4 py-3 text-sm whitespace-pre-line text-ink-2">{inv.notes}</p>}

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <div className="text-xs text-ink-3">صورتحساب به نام</div>
          <Link href={`/admin/members/${inv.userId}`} className="mt-2 flex items-center gap-3">
            <Avatar name={fullName(inv.user)} />
            <span>
              <span className="block font-bold text-ink hover:text-brand-600">{fullName(inv.user)}</span>
              <span className="block text-xs text-ink-3">
                {inv.user.company?.brandName ?? "عضو مستقل"} · <span dir="ltr" className="whitespace-nowrap">{formatMobile(inv.user.mobile)}</span>
              </span>
            </span>
          </Link>
        </Card>
        <Card>
          <div className="text-xs text-ink-3">تاریخ صدور / سررسید</div>
          <div className="mt-2 tabular text-sm text-ink">
            {inv.issueDate ? (
              <>
                <b>{formatJalali(inv.issueDate)}</b> <span className="text-xs text-ink-3">({formatGregorian(inv.issueDate)})</span>
                <span className="mx-1.5 text-ink-3">←</span>
                <b className={inv.status === "OVERDUE" ? "text-danger" : ""}>{inv.dueDate ? formatJalali(inv.dueDate) : "—"}</b>
              </>
            ) : (
              <span className="text-ink-3">هنوز صادر نشده</span>
            )}
          </div>
        </Card>
        <Card>
          <div className="text-xs text-ink-3">مانده‌ی کل حساب عضو</div>
          <div className="mt-2 tabular text-xl font-extrabold text-ink">{formatMoney(inv.previousBalance + (isDraft || inv.status === "CANCELLED" ? 0n : remaining))}</div>
          <div className="text-xs text-ink-3">مانده‌ی قبلی {formatMoney(inv.previousBalance)}</div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
        <Card flush>
          <h2 className="px-5 pt-5 pb-4 text-base font-bold text-ink">آیتم‌ها</h2>
          <Table head={["دسته", "شرح", "تعداد", "فی", "مبلغ", ""]} empty={inv.items.length === 0} emptyText="هنوز آیتمی ندارد." minWidth={640}>
            {inv.items.map((it) => (
              <tr key={it.id}>
                <td>
                  <Badge tone={it.category === "LATE_FEE" ? "red" : it.category === "RENT" ? "brand" : "gray"} dot={false}>
                    {categoryLabel[it.category]}
                  </Badge>
                </td>
                <td>
                  <span className="block font-medium text-ink">{it.title}</span>
                  {(it.titleEn || it.description) && (
                    <span className="block text-xs text-ink-3">
                      {it.titleEn && <span dir="ltr">{it.titleEn}</span>}
                      {it.titleEn && it.description && " · "}
                      {it.description}
                    </span>
                  )}
                  {!it.taxable && <span className="text-[11px] text-ink-3">بدون مالیات</span>}
                </td>
                <td className="tabular">{fa(it.quantity)}</td>
                <td className="tabular text-ink-2">{formatMoney(it.unitPrice)}</td>
                <td className="tabular font-semibold">{formatMoney(it.amount)}</td>
                <td className="w-10">{isDraft && <RemoveItemButton id={it.id} />}</td>
              </tr>
            ))}
          </Table>
        </Card>

        <Card>
          <h2 className="mb-4 text-base font-bold text-ink">جمع فاکتور</h2>
          <dl className="space-y-2.5 text-sm">
            <Row label="جمع آیتم‌ها" value={formatMoney(inv.subtotal)} />
            <Row label="مشمول مالیات" value={formatMoney(inv.taxableAmount)} muted />
            <Row label={`مالیات ${fa(inv.branch.taxPercent)}٪`} value={formatMoney(inv.taxAmount)} />
            {inv.lateFeeAmount > 0n && <Row label="جریمه دیرکرد" value={formatMoney(inv.lateFeeAmount)} danger />}
            <div className="border-t border-line pt-2.5">
              <Row label="جمع کل" value={formatMoney(inv.total)} strong />
            </div>
            {!isDraft && (
              <>
                <Row label="پرداخت‌شده" value={formatMoney(inv.paidAmount)} muted />
                <Row label="مانده" value={formatMoney(remaining)} strong danger={remaining > 0n && inv.status !== "CANCELLED"} />
              </>
            )}
          </dl>
          {inv.lateFeeAmount > 0n && <WaiveForm id={inv.id} />}
          {inv.lateFeeWaived && <p className="mt-3 text-xs text-ink-3">جریمه‌ی این فاکتور بخشیده شده است.</p>}
          {inv.payments.length > 0 && (
            <ul className="mt-4 space-y-1 border-t border-line pt-3 text-xs text-ink-2">
              {inv.payments.map((a) => (
                <li key={a.id} className="flex justify-between">
                  <span>{formatJalali(a.payment.paidAt)}</span>
                  <span className="tabular">{formatMoney(a.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {!isDraft && inv.status !== "CANCELLED" && remaining > 0n && (
        <Card className="mt-6">
          <h2 className="mb-1 text-base font-bold text-ink">ثبت پرداخت</h2>
          <p className="mb-4 text-xs text-ink-3">پرداختی که در حساب بانک دیده‌اید. اول به همین فاکتور می‌خورد؛ اگر بیشتر باشد، به فاکتورهای باز دیگر همین عضو.</p>
          <ActionForm action={recordPaymentAction.bind(null, inv.id)} submitLabel="ثبت پرداخت" className="grid gap-4 sm:grid-cols-3">
            <PaymentFields defaultAmount={remaining} />
          </ActionForm>
        </Card>
      )}

      {inv.status !== "CANCELLED" && (
        <Card className="mt-6">
          <h2 className="mb-1 text-base font-bold text-ink">افزودن هزینه</h2>
          <p className="mb-4 text-xs text-ink-3">
            {isDraft ? "از کاتالوگ انتخاب کنید یا آیتم دستی بنویسید." : "این فاکتور صادر شده و تغییر نمی‌کند؛ هزینه‌ی جدید به پیش‌نویس ماه بعد همین عضو اضافه می‌شود."}
          </p>
          <ActionForm action={addItemAction.bind(null, inv.id)} submitLabel={isDraft ? "افزودن به فاکتور" : "افزودن به ماه بعد"} className="grid gap-4 sm:grid-cols-3">
            <Choice label="از کاتالوگ" name="catalogId" empty="آیتم دستی (پایین)" placeholder="آیتم دستی" options={catalog.map((c) => ({ value: c.id, label: c.title, hint: `${categoryLabel[c.category]} · ${formatMoney(c.price)}` }))} />
            <Input label="تعداد" name="quantity" defaultValue={1} inputMode="numeric" dir="ltr" className="text-left" />
            <Select label="دسته (آیتم دستی)" name="category" defaultValue="OTHER" options={(["MEETING_ROOM", "FOOD_DRINK", "PRINT", "RENT", "OTHER"] as const).map((c) => ({ value: c, label: categoryLabel[c] }))} />
            <Input label="عنوان (آیتم دستی)" name="title" placeholder="مثلاً کارت پارکینگ" />
            <MoneyInput label="مبلغ واحد" name="unitPrice" hint="برای آیتم دستی" />
            <Input label="توضیح" name="description" placeholder="اختیاری؛ روی فاکتور می‌آید" />
          </ActionForm>
        </Card>
      )}

      {history.length > 0 && (
        <Card className="mt-6">
          <h2 className="mb-3 text-base font-bold text-ink">تاریخچه</h2>
          <ol className="space-y-2 text-sm">
            {history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-baseline gap-x-2 text-ink-2">
                <span className="tabular text-xs text-ink-3">{formatJalali(h.createdAt)}</span>
                <b className="font-semibold text-ink">{actionLabel[h.action] ?? h.action}</b>
                <span>توسط {h.user ? fullName(h.user) : "سیستم"}</span>
                {h.reason && <span className="text-ink-3">— {h.reason}</span>}
              </li>
            ))}
          </ol>
        </Card>
      )}
    </>
  );
}

function Row({ label, value, strong, muted, danger }: { label: string; value: string; strong?: boolean; muted?: boolean; danger?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={muted ? "text-ink-3" : "text-ink-2"}>{label}</dt>
      <dd className={`tabular ${strong ? "text-base font-extrabold" : "font-medium"} ${danger ? "text-danger" : muted ? "text-ink-3" : "text-ink"}`}>{value}</dd>
    </div>
  );
}

