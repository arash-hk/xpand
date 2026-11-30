"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { parseSlot, requestBooking } from "@/lib/bookings";
import { mobile as readMobile, text, toFormState, type FormState } from "@/lib/forms";

/** Public request from an outside guest. No login; limited to 2 open requests per phone. */
export async function guestBookAction(_prev: FormState, fd: FormData): Promise<FormState> {
  try {
    const name = text(fd, "guestName", { required: "نام را بنویسید", max: 80 })!;
    const phone = readMobile(fd, "guestMobile");
    const open = await db.booking.count({ where: { guestMobile: phone, status: "REQUESTED", startAt: { gt: new Date() } } });
    if (open >= 2) return { error: "برای این شماره درخواست باز دیگری هست؛ منتظر تماس پذیرش بمانید." };
    const day = String(fd.get("day") ?? "");
    const start = parseSlot(day, String(fd.get("from") ?? ""));
    const end = parseSlot(day, String(fd.get("to") ?? ""));
    if (!start || !end) return { error: "زمان را روی تقویم انتخاب کنید." };
    const room = await db.space.findFirst({ where: { id: String(fd.get("spaceId") ?? ""), type: "MEETING_ROOM", active: true }, select: { id: true } });
    if (!room) return { error: "اتاق پیدا نشد." };
    const r = await requestBooking({ spaceId: room.id, start, end, title: text(fd, "title", { max: 80 }), guestName: name, guestMobile: phone, actorId: null });
    if (!r.ok) return { error: r.error };
  } catch (e) {
    const s = toFormState(e);
    return s?.fieldErrors ? { error: Object.values(s.fieldErrors)[0] } : s;
  }
  revalidatePath("/book");
  return { ok: "درخواست ثبت شد. بعد از بررسی، نتیجه پیامک می‌شود. هزینه در محل دریافت می‌شود." };
}
