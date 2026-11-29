import { Suspense } from "react";
import Link from "next/link";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { formatJalali, formatMoney, fullName } from "@/lib/format";
import { daysFromNow } from "@/lib/jalali";
import { Card, Loading, PageHeader, Table, fa } from "@/components/ui";

export default function AdminHome() {
  return (
    <Suspense fallback={<Loading />}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  const user = await requireAdmin();
  const scope = branchScope(user);
  const soon = daysFromNow(30);
  const [members, overdue, drafts, pendingPayments, ending] = await Promise.all([
    db.user.count({ where: { ...scope, active: true, role: { in: ["MEMBER", "COMPANY_ADMIN"] } } }),
    db.invoice.findMany({ where: { ...scope, status: "OVERDUE" }, include: { user: true }, orderBy: { dueDate: "asc" } }),
    db.invoice.count({ where: { ...scope, status: "DRAFT" } }),
    db.payment.count({ where: { ...scope, status: "PENDING" } }),
    db.contract.count({ where: { ...scope, status: "ACTIVE", endDate: { lte: soon } } }),
  ]);
  const overdueSum = overdue.reduce((s, i) => s + (i.total - i.paidAmount), 0n);

  const cards = [
    { label: "اعضای فعال", value: fa(members), href: "/admin/members" },
    { label: "فاکتورهای معوق", value: fa(overdue.length), sub: formatMoney(overdueSum) },
    { label: "پیش‌نویس در انتظار تأیید", value: fa(drafts) },
    { label: "پرداخت در انتظار تأیید", value: fa(pendingPayments) },
    { label: "قرارداد رو به پایان (۳۰ روز)", value: fa(ending), href: "/admin/contracts?filter=ending" },
  ];

  return (
    <>
      <PageHeader title="داشبورد" sub="نمای کلی شعبه" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {cards.map((c) => {
          const body = (
            <>
              <div className="text-xs text-brand-500">{c.label}</div>
              <div className="mt-2 text-2xl font-bold text-brand-700">{c.value}</div>
              {c.sub && <div className="mt-1 text-xs text-brand-400">{c.sub}</div>}
            </>
          );
          return c.href ? (
            <Link key={c.label} href={c.href} className="rounded-2xl border border-brand-100 bg-white p-4 shadow-sm hover:border-brand-300">
              {body}
            </Link>
          ) : (
            <Card key={c.label}>{body}</Card>
          );
        })}
      </div>

      <Card className="mt-8">
        <h2 className="mb-3 font-semibold text-brand-700">معوقات</h2>
        <Table head={["شماره فاکتور", "عضو", "سررسید", "مانده", "جریمه"]} empty={overdue.length === 0}>
          {overdue.map((i) => (
            <tr key={i.id} className="border-t border-brand-50">
              <td className="py-2 font-mono text-xs" dir="ltr">
                {i.number}
              </td>
              <td>
                <Link href={`/admin/members/${i.userId}`} className="hover:underline">
                  {fullName(i.user)}
                </Link>
              </td>
              <td>{i.dueDate ? formatJalali(i.dueDate) : "—"}</td>
              <td>{formatMoney(i.total - i.paidAmount)}</td>
              <td className="text-red-700">{formatMoney(i.lateFeeAmount)}</td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
