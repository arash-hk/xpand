import { Suspense } from "react";
import Link from "next/link";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { formatJalali, formatMoney, formatTomanShort, fullName } from "@/lib/format";
import { CalendarClock, ClipboardCheck, UserCheck, Wallet } from "lucide-react";
import { daysFromNow } from "@/lib/jalali";
import { Card, Code, PageHeader, StatCard, Table, fa } from "@/components/ui";
import { StatsSkeleton, TableSkeleton } from "@/components/skeleton";

export default function AdminHome() {
  return (
    <Suspense fallback={<><StatsSkeleton /><div className="mt-6"><TableSkeleton rows={6} /></div></>}>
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

  const debtors = new Set(overdue.map((i) => i.userId)).size;

  return (
    <>
      <PageHeader title="داشبورد" sub="نمای کلی امروز شعبه" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="اعضای فعال" value={fa(members)} unit="نفر" icon={<UserCheck />} href="/admin/members" />
        <StatCard label="مطالبات معوق" value={formatTomanShort(overdueSum)} unit="تومان" note={`${fa(overdue.length)} فاکتور · ${fa(debtors)} عضو`} noteTone="red" icon={<Wallet />} iconTone="red" href="/admin/members?status=debtor" />
        <StatCard label="در انتظار تأیید" value={fa(drafts + pendingPayments)} unit="مورد" note={`${fa(drafts)} پیش‌نویس · ${fa(pendingPayments)} پرداخت`} noteTone="amber" icon={<ClipboardCheck />} iconTone="amber" />
        <StatCard label="قرارداد رو به پایان" value={fa(ending)} unit="قرارداد" note="۳۰ روز آینده" noteTone="amber" icon={<CalendarClock />} iconTone="copper" href="/admin/contracts?filter=ending" />
      </div>

      <Card flush className="mt-6">
        <h2 className="px-5 pt-5 pb-4 text-base font-bold text-ink">فاکتورهای معوق</h2>
        <Table head={["شماره فاکتور", "عضو", "سررسید", "مانده", "جریمه"]} empty={overdue.length === 0}>
          {overdue.map((i) => (
            <tr key={i.id}>
              <td>
                <Code>{i.number}</Code>
              </td>
              <td>
                <Link href={`/admin/members/${i.userId}`} className="hover:underline">
                  {fullName(i.user)}
                </Link>
              </td>
              <td>{i.dueDate ? formatJalali(i.dueDate) : "—"}</td>
              <td className="tabular font-medium">{formatMoney(i.total - i.paidAmount)}</td>
              <td className="tabular text-danger">{formatMoney(i.lateFeeAmount)}</td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
