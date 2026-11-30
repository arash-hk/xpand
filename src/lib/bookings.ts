// Meeting-room bookings. Times are 30-minute slots inside the branch's opening hours (Tehran time).
// Members and outside guests request; an admin approves. On approval a member's booking is added
// as a MEETING_ROOM line to their draft invoice; guests pay on site.
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { draftFor, recalcInvoice } from "@/lib/invoicing";
import { addJalaliMonths, jalaliMonthOf, jalaliMonthRange, parseJalali, toJalaliInput } from "@/lib/jalali";
import { sendSms } from "@/lib/sms";
import { smsText } from "@/lib/sms-templates";

type Tx = Prisma.TransactionClient;
export const SLOT_MIN = 30;
const TEHRAN_OFFSET = 3.5 * 3_600_000; // Iran has no daylight saving since 2022
const ACTIVE = ["REQUESTED", "APPROVED"] as const;

/** UTC instant of a Tehran wall-clock time on the Tehran day that `day` (UTC midnight from parseJalali) stands for. */
export const tehranTime = (day: Date, hour: number, minute = 0) => new Date(day.getTime() + (hour * 60 + minute) * 60_000 - TEHRAN_OFFSET);
/** Tehran wall-clock "HH:MM" of an instant. */
export const hhmm = (d: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
/** Minutes since Tehran midnight. */
const minutesOfDay = (d: Date) => {
  const [h, m] = hhmm(d).split(":").map(Number);
  return h * 60 + m;
};

export function hourlyRate(space: { hourlyPrice: bigint | null }, branch: { meetingRoomHourly: bigint }) {
  return space.hourlyPrice ?? branch.meetingRoomHourly;
}

export function bookingPrice(rate: bigint, start: Date, end: Date) {
  const minutes = BigInt(Math.round((end.getTime() - start.getTime()) / 60_000));
  return (rate * minutes) / 60n;
}

export type SlotRules = { openHour: number; closeHour: number };

/** Returns an error message, or null when the slot is bookable by the rules (overlaps are checked separately). */
export function checkSlot(rules: SlotRules, start: Date, end: Date, now = new Date()): string | null {
  if (!(start < end)) return "پایان باید بعد از شروع باشد.";
  if (start.getTime() < now.getTime() - 60_000) return "زمان گذشته را نمی‌شود رزرو کرد.";
  const minutes = (end.getTime() - start.getTime()) / 60_000;
  if (minutes % SLOT_MIN || minutesOfDay(start) % SLOT_MIN) return "رزرو در بازه‌های نیم‌ساعته است.";
  if (minutes > 8 * 60) return "هر رزرو حداکثر ۸ ساعت است.";
  if (toJalaliInput(start) !== toJalaliInput(new Date(end.getTime() - 1))) return "رزرو باید در همان روز تمام شود.";
  const from = minutesOfDay(start);
  const to = from + minutes;
  if (from < rules.openHour * 60 || to > rules.closeHour * 60) return `ساعت کاری اتاق از ${rules.openHour.toLocaleString("fa-IR")} تا ${rules.closeHour.toLocaleString("fa-IR")} است.`;
  return null;
}

/** Busy intervals of rooms in a time window (requested and approved bookings). */
export async function busyIntervals(spaceIds: string[], from: Date, to: Date) {
  return db.booking.findMany({
    where: { spaceId: { in: spaceIds }, status: { in: [...ACTIVE] }, startAt: { lt: to }, endAt: { gt: from } },
    select: { id: true, spaceId: true, startAt: true, endAt: true, status: true, userId: true, guestName: true, title: true },
    orderBy: { startAt: "asc" },
  });
}

export type BookingRequest = {
  spaceId: string;
  start: Date;
  end: Date;
  title?: string | null;
  userId?: string | null;
  guestName?: string | null;
  guestMobile?: string | null;
  actorId: string | null;
};

/** Creates a REQUESTED booking under a lock on the room, refusing overlaps and out-of-hours slots. */
export async function requestBooking(req: BookingRequest) {
  const space = await db.space.findUnique({ where: { id: req.spaceId }, include: { branch: true } });
  if (!space || space.type !== "MEETING_ROOM" || !space.active) return { ok: false as const, error: "اتاق جلسات پیدا نشد." };
  const bad = checkSlot(space.branch, req.start, req.end);
  if (bad) return { ok: false as const, error: bad };
  const price = bookingPrice(hourlyRate(space, space.branch), req.start, req.end);
  try {
    const id = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Space" WHERE id = ${space.id} FOR UPDATE`;
      const clash = await tx.booking.findFirst({ where: { spaceId: space.id, status: { in: [...ACTIVE] }, startAt: { lt: req.end }, endAt: { gt: req.start } } });
      if (clash) throw new Error("CLASH");
      const b = await tx.booking.create({
        data: { branchId: space.branchId, spaceId: space.id, userId: req.userId, guestName: req.guestName, guestMobile: req.guestMobile, title: req.title, startAt: req.start, endAt: req.end, price, createdById: req.actorId },
      });
      await audit(tx, { userId: req.actorId, action: "booking.request", entity: "Booking", entityId: b.id, after: { room: space.code, start: req.start, end: req.end, price, guest: req.guestName ?? undefined } });
      return b.id;
    });
    return { ok: true as const, id, price };
  } catch (e) {
    if (e instanceof Error && e.message === "CLASH") return { ok: false as const, error: "این زمان همین حالا رزرو شده؛ بازه‌ی دیگری انتخاب کنید." };
    throw e;
  }
}

/** The member's draft that a charge on `when` belongs to: that month's, or next month's if that one is already issued. */
async function chargeDraft(tx: Tx, userId: string, branchId: string, when: Date) {
  let [jy, jm] = jalaliMonthOf(when);
  const issued = await tx.invoice.findFirst({ where: { userId, periodStart: jalaliMonthRange(jy, jm).start, status: { notIn: ["DRAFT", "CANCELLED"] } }, select: { id: true } });
  if (issued) [jy, jm] = addJalaliMonths(jy, jm, 1);
  return draftFor(tx, { userId, branchId, jy, jm });
}

export async function approveBooking(id: string, actorId: string | null) {
  const b = await db.booking.findUnique({ where: { id }, include: { space: true, user: { select: { mobile: true } } } });
  if (!b || b.status !== "REQUESTED") return { ok: false as const, error: "این رزرو در انتظار تأیید نیست." };
  await db.$transaction(async (tx) => {
    let invoiceId: string | null = null;
    if (b.userId) {
      const draft = await chargeDraft(tx, b.userId, b.branchId, b.startAt);
      const hours = (b.endAt.getTime() - b.startAt.getTime()) / 3_600_000;
      await tx.invoiceItem.create({
        data: {
          invoiceId: draft.id, category: "MEETING_ROOM", title: `اتاق جلسات ${b.space.name ?? b.space.code}`, titleEn: `Meeting room ${b.space.code}`,
          date: b.startAt, quantity: 1, unitPrice: b.price, amount: b.price, taxable: true,
          description: `${toJalaliInput(b.startAt)} ${hhmm(b.startAt)}–${hhmm(b.endAt)} · ${hours.toLocaleString("fa-IR")} ساعت`, createdById: actorId,
        },
      });
      await recalcInvoice(tx, draft.id);
      invoiceId = draft.id;
    }
    await tx.booking.update({ where: { id }, data: { status: "APPROVED", invoiceId } });
    await audit(tx, { userId: actorId, action: "booking.approve", entity: "Booking", entityId: id, after: { invoiceId, price: b.price } });
  });
  const to = b.user?.mobile ?? b.guestMobile;
  if (to) await sendSms({ kind: "BOOKING", to, tag: `booking:${id}`, body: smsText.bookingApproved(b.space.name ?? b.space.code, b.startAt, hhmm(b.startAt), hhmm(b.endAt), !b.userId) }).catch(() => {});
  return { ok: true as const };
}

export async function rejectBooking(id: string, reason: string, actorId: string) {
  const b = await db.booking.findUnique({ where: { id }, include: { user: { select: { mobile: true } } } });
  if (!b || b.status !== "REQUESTED") return { ok: false as const, error: "این رزرو در انتظار تأیید نیست." };
  await db.$transaction(async (tx) => {
    await tx.booking.update({ where: { id }, data: { status: "REJECTED", rejectReason: reason } });
    await audit(tx, { userId: actorId, action: "booking.reject", entity: "Booking", entityId: id, reason });
  });
  const to = b.user?.mobile ?? b.guestMobile;
  if (to) await sendSms({ kind: "BOOKING", to, tag: `booking-reject:${id}`, body: smsText.bookingRejected(reason) }).catch(() => {});
  return { ok: true as const };
}

/**
 * Cancels a booking. Members may cancel until `cancelHours` before the start; admins any time.
 * A charge still on a draft is removed; on an issued invoice it stays (fix with a corrective invoice).
 */
export async function cancelBooking(id: string, actor: { id: string; isAdmin: boolean }, now = new Date()) {
  const b = await db.booking.findUnique({ where: { id }, include: { branch: { select: { cancelHours: true } }, invoice: { select: { id: true, status: true } } } });
  if (!b || !["REQUESTED", "APPROVED"].includes(b.status)) return { ok: false as const, error: "این رزرو قابل لغو نیست." };
  if (!actor.isAdmin) {
    if (b.userId !== actor.id) return { ok: false as const, error: "این رزرو متعلق به شما نیست." };
    if (b.startAt.getTime() - now.getTime() < b.branch.cancelHours * 3_600_000) {
      return { ok: false as const, error: `لغو تا ${b.branch.cancelHours.toLocaleString("fa-IR")} ساعت قبل از شروع ممکن است؛ با پذیرش تماس بگیرید.` };
    }
  }
  await db.$transaction(async (tx) => {
    if (b.invoice?.status === "DRAFT") {
      await tx.invoiceItem.deleteMany({ where: { invoiceId: b.invoice.id, category: "MEETING_ROOM", date: b.startAt, amount: b.price } });
      await recalcInvoice(tx, b.invoice.id);
    }
    await tx.booking.update({ where: { id }, data: { status: "CANCELLED" } });
    await audit(tx, { userId: actor.id, action: "booking.cancel", entity: "Booking", entityId: id, before: { status: b.status } });
  });
  return { ok: true as const };
}

/** Hourly: SMS one hour before an approved booking starts. */
export async function sendBookingReminders(now = new Date()) {
  const soon = await db.booking.findMany({
    where: { status: "APPROVED", reminderSentAt: null, startAt: { gt: now, lte: new Date(now.getTime() + 75 * 60_000) } },
    include: { space: true, user: { select: { mobile: true } } },
  });
  for (const b of soon) {
    const to = b.user?.mobile ?? b.guestMobile;
    if (to) await sendSms({ kind: "BOOKING", to, tag: `booking-reminder:${b.id}`, body: smsText.bookingReminder(b.space.name ?? b.space.code, hhmm(b.startAt)) }).catch(() => {});
    await db.booking.update({ where: { id: b.id }, data: { reminderSentAt: now } });
  }
  return soon.length;
}

/** Daily: approved bookings that ended become COMPLETED. */
export async function completePastBookings(now = new Date()) {
  const r = await db.booking.updateMany({ where: { status: "APPROVED", endAt: { lt: now } }, data: { status: "COMPLETED" } });
  return r.count;
}

/** Parses "1405/09/10" + "14:30" (Tehran) into an instant. */
export function parseSlot(day: string, time: string): Date | null {
  const d = parseJalali(day);
  const m = time.match(/^(\d{1,2}):(\d{2})$/);
  if (!d || !m) return null;
  return tehranTime(d, Number(m[1]), Number(m[2]));
}
