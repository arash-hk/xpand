import { Suspense } from "react";
import Link from "next/link";
import { CalendarClock, Phone, Users, Wallet } from "lucide-react";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { formatJalali, formatMobile, formatMoney, formatTomanShort, fullName } from "@/lib/format";
import { addJalaliMonths, jalaliMonthLabel, jalaliMonthOf, jalaliMonthRange } from "@/lib/jalali";
import { Avatar, Badge, Card, EmptyState, PageHeader, StatCard, Table, buttonCls, fa } from "@/components/ui";
import { StatsSkeleton, TableSkeleton } from "@/components/skeleton";
import { RemindButton, RunJobs } from "./overdue-ui";

export default function OverduePage() {
  return (
    <>
      <PageHeader title="معوقات" sub="اعضایی که فاکتور سررسیدگذشته دارند؛ به ترتیب روزهای دیرکرد و مبلغ." action={<RunJobs />} />
      <Suspense fallback={<><StatsSkeleton /><div className="mt-6"><TableSkeleton /></div></>}>
        <Overdue />
      </Suspense>
    </>
  );
}

const DAY = 86_400_000;
const BASELINE = 30; // % of invoices paid late before the system (from the XPand manager)

async function Overdue() {
  const admin = await requireAdmin();
  const scope = branchScope(admin);
  const now = new Date();
  const [cy, cm] = jalaliMonthOf(now);
  const months = [-5, -4, -3, -2, -1, 0].map((n) => addJalaliMonths(cy, cm, n));
  const from = jalaliMonthRange(...months[0]).start;

  const [overdue, issued] = await Promise.all([
    db.invoice.findMany({
      where: { ...scope, status: "OVERDUE" },
      include: { user: { include: { company: { select: { brandName: true } } } }, smsLogs: { where: { kind: { in: ["DUE_REMINDER", "OVERDUE_REMINDER"] } }, orderBy: { createdAt: "desc" }, take: 1 } },
    }),
    db.invoice.findMany({
      where: { ...scope, status: { notIn: ["DRAFT", "CANCELLED"] }, periodStart: { gte: from } },
      select: { periodStart: true, dueDate: true, paidAt: true, status: true },
    }),
  ]);

  // Group overdue invoices by member.
  const byUser = new Map<string, { user: (typeof overdue)[number]["user"]; count: number; remaining: bigint; lateFee: bigint; oldestDue: Date; lastReminder: Date | null }>();
  for (const i of overdue) {
    const g = byUser.get(i.userId) ?? { user: i.user, count: 0, remaining: 0n, lateFee: 0n, oldestDue: i.dueDate!, lastReminder: null };
    g.count++;
    g.remaining += i.total - i.paidAmount;
    g.lateFee += i.lateFeeAmount;
    if (i.dueDate! < g.oldestDue) g.oldestDue = i.dueDate!;
    const last = i.smsLogs[0]?.createdAt ?? null;
    if (last && (!g.lastReminder || last > g.lastReminder)) g.lastReminder = last;
    byUser.set(i.userId, g);
  }
  const rows = [...byUser.values()]
    .map((g) => ({ ...g, days: Math.floor((now.getTime() - g.oldestDue.getTime()) / DAY) }))
    .sort((a, b) => b.days - a.days || (b.remaining > a.remaining ? 1 : -1));
  const totalDue = rows.reduce((s, r) => s + r.remaining, 0n);
  const totalFees = rows.reduce((s, r) => s + r.lateFee, 0n);
  const today = now.toDateString();

  // Late-payment rate per month: paid after the due date, or still unpaid past it.
  const rate = months.map(([y, m]) => {
    const start = jalaliMonthRange(y, m).start.getTime();
    const list = issued.filter((i) => i.periodStart.getTime() === start && i.dueDate);
    const due = list.filter((i) => i.dueDate! < now);
    const late = due.filter((i) => (i.paidAt ? i.paidAt > i.dueDate! : true)).length;
    return { label: jalaliMonthLabel(y, m), issued: list.length, pct: due.length ? Math.round((late / due.length) * 100) : null };
  });
  const latest = [...rate].reverse().find((r) => r.pct != null);

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="مطالبات معوق" value={formatTomanShort(totalDue)} unit="تومان" icon={<Wallet />} iconTone="red" />
        <StatCard label="اعضای بدهکار" value={fa(rows.length)} unit="نفر" note={`${fa(overdue.length)} فاکتور`} noteTone="red" icon={<Users />} />
        <StatCard label="جریمه‌ی دیرکرد" value={formatTomanShort(totalFees)} unit="تومان" icon={<CalendarClock />} iconTone="copper" />
        <StatCard
          label="درصد دیرکرد (آخرین ماه)"
          value={latest?.pct != null ? `${fa(latest.pct)}٪` : "—"}
          note={latest?.pct != null ? (latest.pct < BASELINE ? `${fa(BASELINE - latest.pct)}٪ بهتر از قبل` : `خط پایه ${fa(BASELINE)}٪`) : undefined}
          noteTone={latest?.pct != null && latest.pct < BASELINE ? "green" : "gray"}
          icon={<CalendarClock />}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
        <Card flush>
          {rows.length === 0 ? (
            <EmptyState text="هیچ فاکتور معوقی نیست." />
          ) : (
            <Table head={["عضو", "روز دیرکرد", "فاکتور", "مانده", "جریمه", "آخرین یادآوری", ""]} minWidth={860}>
              {rows.map((r) => (
                <tr key={r.user.id}>
                  <td>
                    <Link href={`/admin/members/${r.user.id}`} className="flex items-center gap-2.5">
                      <Avatar name={fullName(r.user)} size="sm" />
                      <span>
                        <span className="block font-semibold text-ink hover:text-brand-600">{fullName(r.user)}</span>
                        <span className="block text-xs text-ink-3">{r.user.company?.brandName ?? "عضو مستقل"}</span>
                      </span>
                    </Link>
                  </td>
                  <td>
                    <Badge tone={r.days > 14 ? "red" : "amber"}>{fa(r.days)} روز</Badge>
                  </td>
                  <td className="tabular">{fa(r.count)}</td>
                  <td className="tabular font-semibold text-danger">{formatMoney(r.remaining)}</td>
                  <td className="tabular text-ink-2">{r.lateFee > 0n ? formatMoney(r.lateFee) : "—"}</td>
                  <td className="tabular text-xs text-ink-3">{r.lastReminder ? formatJalali(r.lastReminder) : "—"}</td>
                  <td>
                    <div className="flex justify-end gap-1.5">
                      <a href={`tel:${r.user.mobile}`} className={buttonCls("secondary", "sm")} title={formatMobile(r.user.mobile)}>
                        <Phone /> تماس
                      </a>
                      <RemindButton userId={r.user.id} sentToday={r.lastReminder?.toDateString() === today} />
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Card>

        <Card>
          <h2 className="text-base font-bold text-ink">درصد فاکتورهای دیرکرددار</h2>
          <p className="mt-1 mb-5 text-xs text-ink-3">پرداخت بعد از سررسید یا هنوز پرداخت‌نشده. خط‌چین: وضعیت قبل از سامانه ({fa(BASELINE)}٪).</p>
          <div className="relative flex h-44 items-end gap-3 border-b border-line">
            <div aria-hidden className="absolute inset-x-0 border-t border-dashed border-danger/50" style={{ bottom: `${BASELINE}%` }} />
            {rate.map((r) => (
              <div key={r.label} className="flex flex-1 flex-col items-center justify-end gap-1.5" style={{ height: "100%" }}>
                <span className="text-[11px] font-semibold text-ink-2 tabular">{r.pct != null ? `${fa(r.pct)}٪` : ""}</span>
                <div
                  className={`w-full max-w-9 rounded-t-md ${r.pct == null ? "bg-line" : r.pct >= BASELINE ? "bg-danger/70" : "bg-brand-600"}`}
                  style={{ height: `${Math.max(r.pct ?? 0, r.pct == null ? 4 : 2)}%` }}
                  title={`${r.label}: ${r.issued} فاکتور`}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-3">
            {rate.map((r) => (
              <span key={r.label} className="flex-1 text-center text-[10px] text-ink-3">
                {r.label.split(" ")[0]}
              </span>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
