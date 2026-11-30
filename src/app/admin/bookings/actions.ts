"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { approveBooking, cancelBooking, parseSlot, rejectBooking, requestBooking } from "@/lib/bookings";
import { mobile as readMobile, FieldError, text, toFormState, type FormState } from "@/lib/forms";

async function scoped(id: string) {
  const admin = await requireAdmin();
  const b = await db.booking.findFirst({ where: { id, ...branchScope(admin) }, select: { id: true } });
  return { admin, b };
}

export async function approveBookingAction(id: string) {
  const { admin, b } = await scoped(id);
  if (b) await approveBooking(id, admin.id);
  revalidatePath("/admin/bookings");
}

export async function rejectBookingAction(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const { admin, b } = await scoped(id);
  if (!b) return { error: "رزرو پیدا نشد." };
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 200);
  if (!reason) return { fieldErrors: { reason: "دلیل را بنویسید" } };
  const r = await rejectBooking(id, reason, admin.id);
  revalidatePath("/admin/bookings");
  return r.ok ? { ok: "رد شد." } : { error: r.error };
}

export async function adminCancelAction(id: string) {
  const { admin, b } = await scoped(id);
  if (b) await cancelBooking(id, { id: admin.id, isAdmin: true });
  revalidatePath("/admin/bookings");
}

/** Admin books on behalf of a member or an outside guest; approved at once. */
export async function adminBookAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  try {
    const room = await db.space.findFirst({ where: { id: String(fd.get("spaceId") ?? ""), ...branchScope(admin), type: "MEETING_ROOM" }, select: { id: true, branchId: true } });
    if (!room) return { error: "اتاق پیدا نشد." };
    const day = String(fd.get("day") ?? "");
    const start = parseSlot(day, String(fd.get("from") ?? ""));
    const end = parseSlot(day, String(fd.get("to") ?? ""));
    if (!start || !end) return { error: "زمان را روی تقویم انتخاب کنید." };
    const userId = text(fd, "userId");
    let guestName: string | null = null;
    let guestMobile: string | null = null;
    if (userId) {
      if (!(await db.user.findFirst({ where: { id: userId, branchId: room.branchId } }))) throw new FieldError("userId", "عضو پیدا نشد");
    } else {
      guestName = text(fd, "guestName", { required: "عضو را انتخاب کنید یا نام مهمان را بنویسید", max: 80 });
      guestMobile = readMobile(fd, "guestMobile");
    }
    const r = await requestBooking({ spaceId: room.id, start, end, title: text(fd, "title", { max: 80 }), userId, guestName, guestMobile, actorId: admin.id });
    if (!r.ok) return { error: r.error };
    await approveBooking(r.id, admin.id);
  } catch (e) {
    const s = toFormState(e);
    return s?.fieldErrors ? { error: Object.values(s.fieldErrors)[0] } : s;
  }
  revalidatePath("/admin/bookings");
  return { ok: "رزرو ثبت و تأیید شد." };
}
