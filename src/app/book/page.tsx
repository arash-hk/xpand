// Public meeting-room booking for outside guests (no login). Shows free/busy only, never names.
import { Suspense } from "react";
import { db } from "@/lib/db";
import { busyIntervals, hourlyRate } from "@/lib/bookings";
import { formatMoney } from "@/lib/format";
import { nowMs, weekOf } from "@/lib/week";
import { BookingCalendar, SideInput } from "@/components/booking-calendar";
import { Logo } from "@/components/sidebar-frame";
import { EmptyState } from "@/components/ui";
import { GridSkeleton } from "@/components/skeleton";
import { WeekNav } from "@/components/week-nav";
import { one } from "@/components/pager";
import { guestBookAction } from "./actions";

export const metadata = { title: "رزرو اتاق جلسات | اکسپند" };

export default function GuestBookingPage(props: PageProps<"/book">) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-8">
      <header className="mb-6 flex items-center gap-3">
        <Logo />
        <div>
          <h1 className="text-xl font-extrabold text-ink">رزرو اتاق جلسات اکسپند</h1>
          <p className="text-sm text-ink-2">برای مهمان‌ها و شرکت‌های بیرونی. بعد از ثبت درخواست، پذیرش تأیید می‌کند و پیامک می‌فرستد.</p>
        </div>
      </header>
      <Suspense fallback={<GridSkeleton tiles={42} />}>
        <Booking searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function Booking({ searchParams }: { searchParams: PageProps<"/book">["searchParams"] }) {
  const sp = await searchParams;
  const branch = (await db.branch.findFirst({ where: { code: (one(sp.branch) ?? "").toUpperCase() } })) ?? (await db.branch.findFirst({ orderBy: { createdAt: "asc" } }));
  if (!branch) return <EmptyState text="شعبه‌ای پیدا نشد." />;
  const rooms = await db.space.findMany({ where: { branchId: branch.id, type: "MEETING_ROOM", active: true }, orderBy: { code: "asc" } });
  if (!rooms.length) return <EmptyState text="این شعبه اتاق جلسات ندارد." />;
  const room = rooms.find((r) => r.id === one(sp.room)) ?? rooms[0];
  const week = weekOf(one(sp.week));
  const busy = await busyIntervals([room.id], week.from, week.to);
  const rate = hourlyRate(room, branch);
  return (
    <>
      <WeekNav base="/book" rooms={rooms.map((r) => ({ id: r.id, name: r.name ?? r.code }))} room={room.id} week={week.days[0].key} prev={week.prev} next={week.next} isThisWeek={week.isThisWeek} label={`${week.days[0].sub} تا ${week.days[6].sub}`} />
      {room.photoKey && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/room-photo/${room.id}`} alt={room.name ?? room.code} className="mb-4 h-40 w-full max-w-md rounded-card border border-line object-cover" />
      )}
      <p className="mb-4 text-xs text-ink-3">
        {branch.name} · {room.name ?? room.code} · ظرفیت {room.capacity.toLocaleString("fa-IR")} نفر · ساعتی {formatMoney(rate)} (پرداخت در محل)
      </p>
      <BookingCalendar
        spaceId={room.id}
        days={week.days}
        openHour={branch.openHour}
        closeHour={branch.closeHour}
        busy={busy.map((b) => ({ start: b.startAt.getTime(), end: b.endAt.getTime() }))}
        hourlyToman={Number(rate / 10n)}
        now={nowMs()}
        action={guestBookAction}
        submitLabel="ثبت درخواست"
      >
        <SideInput label="نام و شرکت" name="guestName" required />
        <SideInput label="موبایل" name="guestMobile" dir="ltr" inputMode="tel" placeholder="09xxxxxxxxx" className="text-left" required />
        <SideInput label="موضوع جلسه (اختیاری)" name="title" maxLength={80} />
      </BookingCalendar>
    </>
  );
}
