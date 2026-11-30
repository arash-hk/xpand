"use server";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { checkbox, FieldError, int, text, toFormState, tomanToRial, type FormState } from "@/lib/forms";
import { toLatinDigits } from "@/lib/jalali";

/** "1" or "0.5" (percent per day) → basis points (100 = 1%). */
function percentToBp(fd: FormData, name: string): number {
  const raw = toLatinDigits(String(fd.get(name) ?? "")).trim().replace("٫", ".");
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(raw)) throw new FieldError(name, "درصد را مثل ۱ یا ۰٫۵ وارد کنید");
  return Math.round(Number(raw) * 100);
}

/** "-2, 0, 3, 7" → [-2, 0, 3, 7] (days relative to the due date). */
function reminderDays(fd: FormData): number[] {
  const raw = toLatinDigits(String(fd.get("reminderDays") ?? "")).replace(/[،]/g, ",").replace(/−/g, "-").trim();
  if (!raw) return [];
  const parts = raw.split(/[,\s]+/).filter(Boolean);
  const nums = parts.map(Number);
  if (nums.some((n) => !Number.isInteger(n) || n < -30 || n > 60)) throw new FieldError("reminderDays", "عددهای صحیح بین ۳۰- و ۶۰ با ویرگول جدا کنید، مثل -2, 0, 3, 7");
  return [...new Set(nums)].sort((a, b) => a - b);
}

export async function saveBranch(branchId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  if (admin.role !== "SUPER_ADMIN" && admin.branchId !== branchId) return { error: "به این شعبه دسترسی ندارید." };
  try {
    const before = await db.branch.findUnique({ where: { id: branchId } });
    if (!before) return { error: "شعبه پیدا نشد." };

    const iban = text(fd, "iban", { max: 40 })?.replace(/\s/g, "").toUpperCase() ?? null;
    if (iban && !/^IR\d{24}$/.test(toLatinDigits(iban))) throw new FieldError("iban", "شبا باید IR و ۲۴ رقم باشد");
    const cap = String(fd.get("lateFeeCapPercent") ?? "").trim();
    const hourly = tomanToRial(fd, "meetingRoomHourly", { required: true });
    if (hourly <= 0n) throw new FieldError("meetingRoomHourly", "نرخ ساعتی را وارد کنید");

    const data = {
      name: text(fd, "name", { required: "نام شعبه را وارد کنید", max: 80 })!,
      nameEn: text(fd, "nameEn", { max: 80 }),
      address: text(fd, "address", { max: 300 }),
      phone: text(fd, "phone", { max: 40 }),
      issuerName: text(fd, "issuerName", { max: 120 }),
      bankName: text(fd, "bankName", { max: 80 }),
      bankAccountNo: text(fd, "bankAccountNo", { max: 40 }),
      iban: iban ? toLatinDigits(iban) : null,
      taxPercent: int(fd, "taxPercent", { min: 0, max: 100 }),
      paymentTermDays: int(fd, "paymentTermDays", { min: 0, max: 90 }),
      lateFeeEnabled: checkbox(fd, "lateFeeEnabled"),
      lateFeeDailyBp: percentToBp(fd, "lateFeeDailyPercent"),
      lateFeeGraceDays: int(fd, "lateFeeGraceDays", { min: 0, max: 60, fallback: 0 }),
      lateFeeCapPercent: cap ? int(fd, "lateFeeCapPercent", { min: 1, max: 1000 }) : null,
      invoiceNotice: text(fd, "invoiceNotice", { max: 500 }),
      invoiceNoticeEn: text(fd, "invoiceNoticeEn", { max: 500 }),
      meetingRoomHourly: hourly,
      reminderDays: reminderDays(fd),
      openHour: int(fd, "openHour", { min: 0, max: 23 }),
      closeHour: int(fd, "closeHour", { min: 1, max: 24 }),
      cancelHours: int(fd, "cancelHours", { min: 0, max: 168 }),
    };
    if (data.closeHour <= data.openHour) throw new FieldError("closeHour", "ساعت پایان باید بعد از شروع باشد");

    await db.$transaction(async (tx) => {
      const after = await tx.branch.update({ where: { id: branchId }, data });
      // Late-fee rule changes get their own action name so they are easy to find in the log.
      const lateFeeChanged = (["lateFeeEnabled", "lateFeeDailyBp", "lateFeeGraceDays", "lateFeeCapPercent"] as const).some((k) => before[k] !== after[k]);
      await audit(tx, { userId: admin.id, action: lateFeeChanged ? "branch.latefee.update" : "branch.update", entity: "Branch", entityId: branchId, before, after });
    });
  } catch (e) {
    return toFormState(e);
  }
  return { ok: "تنظیمات ذخیره شد." };
}
