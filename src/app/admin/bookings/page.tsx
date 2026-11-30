import { Suspense } from "react";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { busyIntervals, hhmm, hourlyRate } from "@/lib/bookings";
import { formatJalali, formatMobile, formatMoney, fullName } from "@/lib/format";
import { nowMs, weekOf } from "@/lib/week";
import { BookingCalendar, SideInput } from "@/components/booking-calendar";
import { Choice } from "@/components/admin-fields";
import { Badge, Card, EmptyState, PageHeader, Table, Toolbar } from "@/components/ui";
import { GridSkeleton, TableSkeleton } from "@/components/skeleton";
import { LinkTabs } from "@/components/tabs";
import { WeekNav } from "@/components/week-nav";
import { one } from "@/components/pager";
import { adminBookAction } from "./actions";
import { BookingStatusBadge } from "./labels";
import { AdminCancel, ReviewBooking } from "./bookings-ui";

export default function AdminBookingsPage(props: PageProps<"/admin/bookings">) {
  return (
    <>
      <PageHeader title="رزرو اتاق جلسات" sub="درخواست‌های اعضا و مهمان‌ها را تأیید کنید یا از روی تقویم برایشان رزرو بگذارید. لینک رزرو مهمان: /book" />
      <Suspense fallback={<TableSkeleton rows={4} />}>
        <Requests searchParams={props.searchParams} />
      </Suspense>
      <div className="mt-8">
        <Suspense fallback={<GridSkeleton tiles={42} />}>
          <Calendar searchParams={props.searchParams} />
        </Suspense>
      </div>
    </>
  );
}

const tabs = { requested: "در انتظار تأیید", upcoming: "پیش رو", past: "گذشته", all: "همه" } as const;
type Tab = keyof typeof tabs;

async function Requests({ searchParams }: { searchParams: PageProps<"/admin/bookings">["searchParams"] }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const t = one(sp.status) as Tab | undefined;
  const tab: Tab = t && t in tabs ? t : "requested";
  const now = new Date();
  const where: Record<Tab, Prisma.BookingWhereInput> = {
    requested: { status: "REQUESTED" },
    upcoming: { status: "APPROVED", startAt: { gte: now } },
    past: { startAt: { lt: now } },
    all: {},
  };
  const keys = Object.keys(tabs) as Tab[];
  const scope = branchScope(admin);
  const [counts, list] = await Promise.all([
    Promise.all(keys.map((k) => db.booking.count({ where: { ...scope, ...where[k] } }))),
    db.booking.findMany({ where: { ...scope, ...where[tab] }, include: { space: true, user: true }, orderBy: { startAt: tab === "past" || tab === "all" ? "desc" : "asc" }, take: 50 }),
  ]);

  return (
    <Card flush>
      <Toolbar>
        <LinkTabs base="/admin/bookings" param="status" active={tab} keep={{ room: one(sp.room), week: one(sp.week) }} items={keys.map((k, i) => ({ value: k, label: tabs[k], count: counts[i] }))} />
      </Toolbar>
      {list.length ? (
        <Table head={["اتاق", "رزروکننده", "تاریخ و ساعت", "موضوع", "هزینه", "وضعیت", ""]} minWidth={900}>
          {list.map((b) => (
            <tr key={b.id}>
              <td className="font-medium">{b.space.name ?? b.space.code}</td>
              <td>
                {b.user ? (
                  <Link href={`/admin/members/${b.user.id}`} className="font-semibold hover:text-brand-600">
                    {fullName(b.user)}
                  </Link>
                ) : (
                  <span>
                    <span className="font-semibold">{b.guestName}</span> <Badge tone="copper" dot={false}>مهمان</Badge>
                    <span dir="ltr" className="block text-right font-mono text-xs text-ink-3">
                      {b.guestMobile && formatMobile(b.guestMobile)}
                    </span>
                  </span>
                )}
              </td>
              <td className="tabular text-ink-2">
                {formatJalali(b.startAt)} · {hhmm(b.startAt)}–{hhmm(b.endAt)}
              </td>
              <td className="text-ink-2">{b.title ?? "—"}</td>
              <td className="tabular">{formatMoney(b.price)}</td>
              <td>
                <BookingStatusBadge status={b.status} />
              </td>
              <td>
                {b.status === "REQUESTED" ? <ReviewBooking id={b.id} /> : b.status === "APPROVED" && b.startAt > now ? <div className="flex justify-end"><AdminCancel id={b.id} /></div> : null}
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <EmptyState text={tab === "requested" ? "درخواستی در انتظار نیست." : "رزروی نیست."} />
      )}
    </Card>
  );
}

async function Calendar({ searchParams }: { searchParams: PageProps<"/admin/bookings">["searchParams"] }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const scope = branchScope(admin);
  if (!scope.branchId) return <EmptyState text="برای دیدن تقویم، از بالای منو یک شعبه انتخاب کنید." />;
  const branch = await db.branch.findUnique({ where: { id: scope.branchId } });
  const rooms = await db.space.findMany({ where: { branchId: scope.branchId, type: "MEETING_ROOM", active: true }, orderBy: { code: "asc" } });
  if (!branch || !rooms.length) return <EmptyState text="این شعبه اتاق جلسات ندارد. از «فضاها» یک اتاق جلسات بسازید." />;
  const room = rooms.find((r) => r.id === one(sp.room)) ?? rooms[0];
  const week = weekOf(one(sp.week));
  const [busy, members] = await Promise.all([
    busyIntervals([room.id], week.from, week.to),
    db.user.findMany({ where: { branchId: branch.id, active: true, role: { in: ["MEMBER", "COMPANY_ADMIN"] } }, select: { id: true, firstName: true, lastName: true, mobile: true }, orderBy: [{ lastName: "asc" }] }),
  ]);
  const names = new Map(
    (await db.user.findMany({ where: { id: { in: busy.map((b) => b.userId).filter((x): x is string => !!x) } }, select: { id: true, firstName: true, lastName: true } })).map((u) => [u.id, fullName(u)]),
  );
  const rate = hourlyRate(room, branch);

  return (
    <>
      <h2 className="mb-3 text-lg font-bold text-ink">تقویم و رزرو برای دیگران</h2>
      <WeekNav base="/admin/bookings" rooms={rooms.map((r) => ({ id: r.id, name: r.name ?? r.code }))} room={room.id} week={week.days[0].key} prev={week.prev} next={week.next} isThisWeek={week.isThisWeek} label={`${week.days[0].sub} تا ${week.days[6].sub}`} />
      <BookingCalendar
        spaceId={room.id}
        days={week.days}
        openHour={branch.openHour}
        closeHour={branch.closeHour}
        busy={busy.map((b) => ({ start: b.startAt.getTime(), end: b.endAt.getTime(), text: `${b.status === "REQUESTED" ? "درخواست · " : ""}${b.userId ? names.get(b.userId) : b.guestName}` }))}
        hourlyToman={Number(rate / 10n)}
        now={nowMs()}
        action={adminBookAction}
        submitLabel="ثبت و تأیید رزرو"
      >
        <Choice label="عضو" name="userId" empty="مهمان بیرونی (پایین)" placeholder="جستجوی عضو…" options={members.map((m) => ({ value: m.id, label: fullName(m), hint: m.mobile }))} />
        <SideInput label="یا نام مهمان" name="guestName" placeholder="نام و شرکت" />
        <SideInput label="موبایل مهمان" name="guestMobile" dir="ltr" placeholder="09xxxxxxxxx" className="text-left" />
        <SideInput label="موضوع" name="title" maxLength={80} />
      </BookingCalendar>
    </>
  );
}
