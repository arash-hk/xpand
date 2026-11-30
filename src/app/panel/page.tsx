import { Suspense } from "react";
import Link from "next/link";
import { CalendarDays, DoorOpen, Pin, Receipt, Wallet } from "lucide-react";
import { db } from "@/lib/db";
import { requireMember } from "@/lib/auth";
import { hhmm } from "@/lib/bookings";
import { formatJalali, formatMoney, formatTomanShort, fullName } from "@/lib/format";
import { ActionForm } from "@/components/action-form";
import { Input } from "@/components/admin-fields";
import { Badge, Card, Code, PageHeader, StatCard, Table } from "@/components/ui";
import { StatsSkeleton } from "@/components/skeleton";
import { spaceTypeLabel } from "@/app/admin/spaces/labels";
import { requestTeammateAction } from "./team-actions";

export default function PanelHome() {
  return (
    <Suspense fallback={<StatsSkeleton count={3} />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const me = await requireMember();
  const now = new Date();
  const isManager = me.role === "COMPANY_ADMIN" && !!me.companyId;
  const [company, contracts, open, nextBooking, news, team] = await Promise.all([
    me.companyId ? db.company.findUnique({ where: { id: me.companyId } }) : null,
    db.contract.findMany({ where: { status: "ACTIVE", OR: [{ userId: me.id }, ...(me.companyId ? [{ companyId: me.companyId }] : [])] }, include: { space: true }, orderBy: { startDate: "asc" } }),
    db.invoice.findMany({ where: { userId: me.id, status: { in: ["SENT", "PARTIALLY_PAID", "OVERDUE"] } }, orderBy: { dueDate: "asc" } }),
    db.booking.findFirst({ where: { userId: me.id, status: { in: ["APPROVED", "REQUESTED"] }, startAt: { gte: now } }, include: { space: true }, orderBy: { startAt: "asc" } }),
    db.announcement.findMany({ where: { branchId: me.branchId ?? "__none__", publishAt: { lte: now }, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }, orderBy: [{ pinned: "desc" }, { publishAt: "desc" }], take: 5 }),
    isManager ? db.user.findMany({ where: { companyId: me.companyId, OR: [{ active: true }, { approvalPending: true }] }, orderBy: [{ approvalPending: "desc" }, { lastName: "asc" }] }) : Promise.resolve([]),
  ]);
  const due = open.reduce((s, i) => s + (i.total - i.paidAmount), 0n);
  const oldest = open[0];
  const contract = contracts[0];

  return (
    <>
      <PageHeader title={`سلام ${me.firstName}`} sub={company ? `برند ${company.brandName}${isManager ? " · مدیر برند" : ""}` : "عضو اکسپند"} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="مانده‌ی قابل پرداخت"
          value={due > 0n ? formatTomanShort(due) : "تسویه"}
          unit={due > 0n ? "تومان" : undefined}
          note={oldest?.dueDate ? `سررسید ${formatJalali(oldest.dueDate)}` : undefined}
          noteTone={oldest?.status === "OVERDUE" ? "red" : "amber"}
          icon={<Wallet />}
          iconTone={due > 0n ? "red" : "green"}
          href="/panel/invoices"
        />
        <StatCard label="فضای من" value={contract ? contract.space.code : "—"} note={contract ? (contract.endDate ? `تا ${formatJalali(contract.endDate)}` : "قرارداد باز") : undefined} icon={<DoorOpen />} />
        <StatCard
          label="رزرو بعدی اتاق جلسات"
          value={nextBooking ? formatJalali(nextBooking.startAt) : "—"}
          note={nextBooking ? `${hhmm(nextBooking.startAt)} · ${nextBooking.space.name ?? nextBooking.space.code}${nextBooking.status === "REQUESTED" ? " · در انتظار" : ""}` : "رزرو کنید"}
          icon={<CalendarDays />}
          iconTone="copper"
          href="/panel/bookings"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {due > 0n && oldest && (
            <Card className="flex flex-wrap items-center justify-between gap-3 bg-danger-bg/40">
              <span className="text-sm text-ink">
                {open.length.toLocaleString("fa-IR")} فاکتور باز به مبلغ <b className="tabular">{formatMoney(due)}</b>
              </span>
              <Link href={`/panel/invoices/${oldest.id}`} className="inline-flex items-center gap-1.5 rounded-control bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
                <Receipt className="size-4" /> پرداخت
              </Link>
            </Card>
          )}

          <Card flush>
            <h2 className="px-5 pt-5 pb-4 text-base font-bold text-ink">فضای من</h2>
            <Table head={["فضا", "نوع", "از", "تا", "ماهانه"]} empty={contracts.length === 0} minWidth={520}>
              {contracts.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Code>{c.space.code}</Code>
                  </td>
                  <td>{spaceTypeLabel[c.space.type]}</td>
                  <td className="tabular">{formatJalali(c.startDate)}</td>
                  <td className="tabular">{c.endDate ? formatJalali(c.endDate) : "نامحدود"}</td>
                  {/* Only the billed person or the brand manager sees the price. */}
                  <td className="tabular">{c.userId === me.id || isManager ? formatMoney(c.monthlyPrice) : "—"}</td>
                </tr>
              ))}
            </Table>
          </Card>

          {isManager && (
            <Card flush>
              <h2 className="px-5 pt-5 pb-4 text-base font-bold text-ink">اعضای برند</h2>
              <Table head={["نام", "موبایل", ""]} minWidth={420}>
                {team.map((m) => (
                  <tr key={m.id}>
                    <td>{fullName(m)}</td>
                    <td dir="ltr" className="font-mono text-xs">
                      {m.mobile}
                    </td>
                    <td>{m.id === me.id ? <Badge tone="brand">شما</Badge> : m.approvalPending ? <Badge tone="amber">در انتظار تأیید ادمین</Badge> : null}</td>
                  </tr>
                ))}
              </Table>
              <div className="border-t border-line p-5">
                <h3 className="mb-3 text-sm font-bold text-ink">افزودن عضو به برند</h3>
                <ActionForm action={requestTeammateAction} submitLabel="ارسال برای تأیید" className="grid gap-4 sm:grid-cols-3">
                  <Input label="نام" name="firstName" />
                  <Input label="نام خانوادگی" name="lastName" />
                  <Input label="موبایل" name="mobile" dir="ltr" className="text-left" placeholder="09xxxxxxxxx" />
                </ActionForm>
              </div>
            </Card>
          )}
        </div>

        <Card>
          <h2 className="mb-4 text-base font-bold text-ink">اطلاعیه‌ها</h2>
          {news.length ? (
            <ul className="space-y-3">
              {news.map((a) => (
                <li key={a.id} className={`rounded-control p-3 ${a.pinned ? "bg-copper-soft" : "bg-subtle"}`}>
                  <div className="flex items-center gap-1.5 text-sm font-bold text-ink">
                    {a.pinned && <Pin className="size-3.5 text-copper" />}
                    {a.title}
                  </div>
                  <p className="mt-1 text-sm leading-6 whitespace-pre-line text-ink-2">{a.body}</p>
                  <span className="mt-1 block text-[11px] text-ink-3">{formatJalali(a.publishAt)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-3">اطلاعیه‌ی تازه‌ای نیست.</p>
          )}
        </Card>
      </div>
    </>
  );
}
