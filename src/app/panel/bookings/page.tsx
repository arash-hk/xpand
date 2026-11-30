import { Suspense } from "react";
import { db } from "@/lib/db";
import { requireMember } from "@/lib/auth";
import { busyIntervals, hhmm, hourlyRate } from "@/lib/bookings";
import { formatJalali, formatMoney } from "@/lib/format";
import { weekOf } from "@/lib/week";
import { BookingCalendar, SideInput } from "@/components/booking-calendar";
import { Card, EmptyState, PageHeader, Table } from "@/components/ui";
import { GridSkeleton } from "@/components/skeleton";
import { WeekNav } from "@/components/week-nav";
import { one } from "@/components/pager";
import { ExportForm } from "@/components/export-form";
import { BookingStatusBadge } from "@/app/admin/bookings/labels";
import { memberBookAction, memberCancelAction } from "./actions";
import { CancelButton } from "./cancel-button";

export default function MemberBookingsPage(props: PageProps<"/panel/bookings">) {
  return (
    <>
      <PageHeader title="رزرو اتاق جلسات" sub="زمان دلخواه را روی تقویم انتخاب کنید. بعد از تأیید ادمین، هزینه به فاکتور ماهانه‌تان اضافه می‌شود." />
      <Suspense fallback={<GridSkeleton tiles={42} />}>
        <Bookings searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function Bookings({ searchParams }: { searchParams: PageProps<"/panel/bookings">["searchParams"] }) {
  const me = await requireMember();
  const sp = await searchParams;
  const branch = await db.branch.findUnique({ where: { id: me.branchId ?? "__none__" } });
  if (!branch) return <EmptyState text="شعبه‌ی شما پیدا نشد." />;
  const rooms = await db.space.findMany({ where: { branchId: branch.id, type: "MEETING_ROOM", active: true }, orderBy: { code: "asc" } });
  if (!rooms.length) return <EmptyState text="این شعبه اتاق جلسات ندارد." />;
  const room = rooms.find((r) => r.id === one(sp.room)) ?? rooms[0];
  const week = weekOf(one(sp.week));
  const [busy, mine] = await Promise.all([
    busyIntervals([room.id], week.from, week.to),
    db.booking.findMany({ where: { userId: me.id }, include: { space: true }, orderBy: { startAt: "desc" }, take: 20 }),
  ]);
  const rate = hourlyRate(room, branch);
  const now = new Date();

  return (
    <>
      <WeekNav base="/panel/bookings" rooms={rooms.map((r) => ({ id: r.id, name: r.name ?? r.code }))} room={room.id} week={week.days[0].key} prev={week.prev} next={week.next} isThisWeek={week.isThisWeek} label={`${week.days[0].sub} تا ${week.days[6].sub}`} />
      {room.photoKey && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/room-photo/${room.id}`} alt={room.name ?? room.code} className="mb-4 h-40 w-full max-w-md rounded-card border border-line object-cover" />
      )}
      <p className="mb-4 text-xs text-ink-3">
        {room.name ?? room.code} · ظرفیت {room.capacity.toLocaleString("fa-IR")} نفر{room.amenities.length ? ` · ${room.amenities.join("، ")}` : ""} · ساعتی {formatMoney(rate)} · لغو تا {branch.cancelHours.toLocaleString("fa-IR")} ساعت قبل
      </p>
      <BookingCalendar
        spaceId={room.id}
        days={week.days}
        openHour={branch.openHour}
        closeHour={branch.closeHour}
        busy={busy.map((b) => ({ start: b.startAt.getTime(), end: b.endAt.getTime(), mine: b.userId === me.id }))}
        hourlyToman={Number(rate / 10n)}
        now={now.getTime()}
        action={memberBookAction}
        submitLabel="ثبت درخواست رزرو"
      >
        <SideInput label="موضوع جلسه (اختیاری)" name="title" placeholder="مثلاً جلسه با مشتری" maxLength={80} />
      </BookingCalendar>

      <Card flush className="mt-6">
        <h2 className="px-5 pt-5 pb-3 text-base font-bold text-ink">رزروهای من</h2>
        <ExportForm kind="bookings" />
        {mine.length ? (
          <Table head={["اتاق", "تاریخ", "ساعت", "هزینه", "وضعیت", ""]} minWidth={640}>
            {mine.map((b) => (
              <tr key={b.id}>
                <td className="font-medium">{b.space.name ?? b.space.code}</td>
                <td className="tabular text-ink-2">{formatJalali(b.startAt)}</td>
                <td className="tabular text-ink-2">
                  {hhmm(b.startAt)}–{hhmm(b.endAt)}
                </td>
                <td className="tabular">{formatMoney(b.price)}</td>
                <td>
                  <BookingStatusBadge status={b.status} />
                  {b.rejectReason && <span className="mt-0.5 block text-[11px] text-ink-3">{b.rejectReason}</span>}
                </td>
                <td className="text-left">
                  {["REQUESTED", "APPROVED"].includes(b.status) && b.startAt.getTime() - now.getTime() > branch.cancelHours * 3_600_000 && <CancelButton action={memberCancelAction.bind(null, b.id)} />}
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <EmptyState text="هنوز رزروی ندارید." />
        )}
      </Card>
    </>
  );
}
