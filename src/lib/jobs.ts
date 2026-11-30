// Daily jobs (run once a night by cron, or from the admin's "run now" button). Safe to rerun:
// each step only changes what is out of date and SMS are de-duplicated by tag.
// No Next.js imports here, so the CLI script can run it too.
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { computeLateFee, deriveStatus, lateFeeBase } from "@/lib/billing";
import { generateDrafts, recalcInvoice } from "@/lib/invoicing";
import { jalaliMonthOf, parseJalali, toJalaliInput } from "@/lib/jalali";
import { sendSms } from "@/lib/sms";
import { fetchAndStoreRate } from "@/lib/rates";
import { completePastBookings, sendBookingReminders } from "@/lib/bookings";
import { smsText } from "@/lib/sms-templates";

const DAY = 86_400_000;
const OPEN = ["SENT", "PARTIALLY_PAID", "OVERDUE"] as const;
/** Calendar-day difference in Tehran time (positive = `b` is after `a`). */
const tehranDays = (a: Date, b: Date) => Math.round((parseJalali(toJalaliInput(b))!.getTime() - parseJalali(toJalaliInput(a))!.getTime()) / DAY);

async function alreadySent(invoiceId: string, tag: string) {
  return !!(await db.smsLog.findFirst({ where: { invoiceId, tag }, select: { id: true } }));
}

/** Sent / partly paid invoices past their due date become OVERDUE. */
export async function markOverdue(branchIds: string[], now: Date) {
  const due = await db.invoice.findMany({ where: { branchId: { in: branchIds }, status: { in: ["SENT", "PARTIALLY_PAID"] }, dueDate: { lt: now } } });
  let n = 0;
  for (const inv of due) {
    const status = deriveStatus({ status: inv.status, total: inv.total, paidAmount: inv.paidAmount, dueDate: inv.dueDate, asOf: now });
    if (status !== "OVERDUE") continue;
    await db.$transaction(async (tx) => {
      await tx.invoice.update({ where: { id: inv.id }, data: { status } });
      await audit(tx, { userId: null, action: "invoice.overdue", entity: "Invoice", entityId: inv.id, before: { status: inv.status }, after: { status } });
    });
    n++;
  }
  return n;
}

/**
 * Keeps one LATE_FEE line per overdue invoice up to date (1%/day on the unpaid subtotal, tax excluded).
 * Skips branches with the fee switched off, waived invoices and invoices with a payment waiting for approval.
 */
export async function applyLateFees(branchIds: string[], now: Date) {
  const branches = await db.branch.findMany({ where: { id: { in: branchIds }, lateFeeEnabled: true } });
  let changed = 0;
  let notified = 0;
  for (const b of branches) {
    const rules = { enabled: true, dailyBp: b.lateFeeDailyBp, graceDays: b.lateFeeGraceDays, capPercent: b.lateFeeCapPercent };
    const invoices = await db.invoice.findMany({
      where: { branchId: b.id, status: "OVERDUE", lateFeeWaived: false, payments: { none: { payment: { status: "PENDING" } } } },
      include: { items: { where: { category: "LATE_FEE" } }, user: { select: { mobile: true } } },
    });
    for (const inv of invoices) {
      const { days, fee } = computeLateFee({ base: lateFeeBase(inv), dueDate: inv.dueDate!, asOf: now, rules });
      const line = inv.items[0];
      if ((line?.amount ?? 0n) === fee) continue;
      await db.$transaction(async (tx) => {
        const data = { title: `جریمه دیرکرد (${days.toLocaleString("fa-IR")} روز)`, titleEn: `Late fee (${days} days)`, unitPrice: fee, amount: fee, quantity: 1, taxable: false, date: now };
        if (line && fee === 0n) await tx.invoiceItem.delete({ where: { id: line.id } });
        else if (line) await tx.invoiceItem.update({ where: { id: line.id }, data });
        else await tx.invoiceItem.create({ data: { ...data, invoiceId: inv.id, category: "LATE_FEE" } });
        await recalcInvoice(tx, inv.id);
        await audit(tx, { userId: null, action: "latefee.apply", entity: "Invoice", entityId: inv.id, before: { lateFee: line?.amount ?? 0n }, after: { lateFee: fee, days } });
      });
      changed++;
      if (fee > 0n && !(await alreadySent(inv.id, "latefee"))) {
        await sendSms({ kind: "LATE_FEE_APPLIED", to: inv.user.mobile, invoiceId: inv.id, tag: "latefee", body: smsText.lateFeeApplied(inv.number) }).catch(() => {});
        notified++;
      }
    }
  }
  return { changed, notified };
}

/** Reminder SMS on the branch's schedule (e.g. -2, 0, +3, +7 days from due). Paid invoices drop out. */
export async function sendReminders(branchIds: string[], now: Date) {
  const branches = await db.branch.findMany({ where: { id: { in: branchIds } }, select: { id: true, reminderDays: true, lateFeeEnabled: true } });
  let sent = 0;
  for (const b of branches) {
    if (!b.reminderDays.length) continue;
    const invoices = await db.invoice.findMany({ where: { branchId: b.id, status: { in: [...OPEN] }, dueDate: { not: null } }, include: { user: { select: { mobile: true } } } });
    for (const inv of invoices) {
      const offset = tehranDays(inv.dueDate!, now); // days after due (negative = before)
      if (!b.reminderDays.includes(offset)) continue;
      const tag = `reminder:${offset}`;
      if (await alreadySent(inv.id, tag)) continue;
      const remaining = inv.total - inv.paidAmount;
      if (remaining <= 0n) continue;
      const body = offset <= 0 ? smsText.dueSoon(inv.number, -offset, remaining) : smsText.overdue(inv.number, offset, remaining, b.lateFeeEnabled);
      await sendSms({ kind: offset <= 0 ? "DUE_REMINDER" : "OVERDUE_REMINDER", to: inv.user.mobile, invoiceId: inv.id, tag, body }).catch(() => {});
      sent++;
    }
  }
  return sent;
}

/** On the 1st of a Jalali month, build that month's drafts for every branch. */
export async function monthlyDrafts(branchIds: string[], now: Date, actorId: string | null) {
  const [, , day] = toJalaliInput(now).split("/").map(Number);
  if (day !== 1) return null;
  const [jy, jm] = jalaliMonthOf(now);
  let created = 0;
  for (const id of branchIds) created += (await generateDrafts({ branchId: id, jy, jm, actorId })).created;
  return created;
}

export type DailyResult = { overdue: number; lateFees: number; lateFeeSms: number; reminders: number; drafts: number | null; rate: string | null };

export async function runDailyJobs(opts: { branchIds?: string[]; now?: Date; actorId?: string | null } = {}): Promise<DailyResult> {
  const now = opts.now ?? new Date();
  const branchIds = opts.branchIds ?? (await db.branch.findMany({ select: { id: true } })).map((b) => b.id);
  const drafts = await monthlyDrafts(branchIds, now, opts.actorId ?? null);
  const overdue = await markOverdue(branchIds, now);
  const fees = await applyLateFees(branchIds, now);
  const reminders = await sendReminders(branchIds, now);
  await completePastBookings(now);
  const r = opts.now ? null : await fetchAndStoreRate(); // also refresh the USD rate (hourly cron does the rest)
  return { overdue, lateFees: fees.changed, lateFeeSms: fees.notified, reminders, drafts, rate: r && "rate" in r ? r.rate.toString() : null };
}

/** Hourly: USD rate and meeting-room reminders. */
export async function runHourlyJobs(now = new Date()) {
  const r = await fetchAndStoreRate();
  const bookingReminders = await sendBookingReminders(now);
  return { rate: "rate" in r ? r.rate.toString() : null, rateError: "error" in r ? r.error : null, bookingReminders };
}
