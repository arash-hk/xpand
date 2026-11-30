"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireMember } from "@/lib/auth";
import { cancelBooking, parseSlot, requestBooking } from "@/lib/bookings";
import type { FormState } from "@/lib/forms";

export async function memberBookAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMember();
  const spaceId = String(fd.get("spaceId") ?? "");
  const day = String(fd.get("day") ?? "");
  const start = parseSlot(day, String(fd.get("from") ?? ""));
  const end = parseSlot(day, String(fd.get("to") ?? ""));
  if (!start || !end) return { error: "زمان را روی تقویم انتخاب کنید." };
  const room = await db.space.findFirst({ where: { id: spaceId, branchId: me.branchId ?? "__none__", type: "MEETING_ROOM", active: true }, select: { id: true } });
  if (!room) return { error: "اتاق پیدا نشد." };
  const title = String(fd.get("title") ?? "").trim().slice(0, 80) || null;
  const r = await requestBooking({ spaceId: room.id, start, end, title, userId: me.id, actorId: me.id });
  if (!r.ok) return { error: r.error };
  revalidatePath("/panel/bookings");
  return { ok: "درخواست ثبت شد. بعد از تأیید ادمین پیامک می‌گیرید و هزینه به فاکتورتان اضافه می‌شود." };
}

export async function memberCancelAction(id: string) {
  const me = await requireMember();
  await cancelBooking(id, { id: me.id, isAdmin: false });
  revalidatePath("/panel/bookings");
}
