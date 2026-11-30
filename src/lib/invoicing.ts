// Invoice workflow with database access. Pure money rules stay in billing.ts.
// Periods are Jalali calendar months; drafts are made on the 1st for that same month.
import { randomUUID } from "node:crypto";
import type { Prisma, SpaceType } from "@prisma/client";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { computeTotals, invoiceNumber, prorate } from "@/lib/billing";
import { jalaliYear } from "@/lib/format";
import { addJalaliMonths, jalaliMonthOf, jalaliMonthRange, toJalaliInput } from "@/lib/jalali";
import { sendSms } from "@/lib/sms";
import { smsText } from "@/lib/sms-templates";

type Tx = Prisma.TransactionClient;

const OPEN_STATUSES = ["SENT", "PARTIALLY_PAID", "OVERDUE"] as const;

export const draftNumber = () => `DRAFT-${randomUUID().slice(0, 8)}`;

const rentTitles: Record<SpaceType, [string, string]> = {
  HOT_DESK: ["میز اشتراکی تمام‌وقت", "Coworking Hot Desk Full Time"],
  DEDICATED_DESK: ["میز اختصاصی تمام‌وقت", "Coworking Dedicated Desk Full Time"],
  PRIVATE_OFFICE: ["اتاق خصوصی", "Private Office"],
  MEETING_ROOM: ["اتاق جلسات", "Meeting room"],
  VIRTUAL_OFFICE: ["دفتر مجازی", "Virtual Office"],
};

/** Recomputes the stored totals of an invoice from its items. */
export async function recalcInvoice(tx: Tx, invoiceId: string) {
  const inv = await tx.invoice.findUniqueOrThrow({ where: { id: invoiceId }, include: { items: true, branch: { select: { taxPercent: true } } } });
  const totals = computeTotals(inv.items, inv.branch.taxPercent);
  return tx.invoice.update({ where: { id: invoiceId }, data: totals });
}

/** The member's draft for a Jalali month, created empty when missing. */
export async function draftFor(tx: Tx, opts: { userId: string; branchId: string; jy: number; jm: number }) {
  const { start, end } = jalaliMonthRange(opts.jy, opts.jm);
  const found = await tx.invoice.findFirst({ where: { userId: opts.userId, periodStart: start, status: "DRAFT" } });
  return found ?? tx.invoice.create({ data: { branchId: opts.branchId, userId: opts.userId, number: draftNumber(), periodStart: start, periodEnd: end } });
}

/**
 * Builds the month's drafts from contracts: one invoice per billed member, one rent line per
 * contract, prorated by days when the contract starts or ends inside the month. Safe to run again:
 * contracts already on that month's invoice are skipped.
 */
export async function generateDrafts(opts: { branchId: string; jy: number; jm: number; actorId: string | null }) {
  const { start, end } = jalaliMonthRange(opts.jy, opts.jm);
  const contracts = await db.contract.findMany({
    where: { branchId: opts.branchId, status: { in: ["ACTIVE", "ENDED"] }, startDate: { lte: end }, OR: [{ endDate: null }, { endDate: { gte: start } }] },
    include: { space: true },
  });
  const existing = await db.invoice.findMany({
    where: { branchId: opts.branchId, periodStart: start, status: { not: "CANCELLED" } },
    include: { items: { select: { contractId: true, category: true } } },
  });
  let created = 0;
  let added = 0;
  let skipped = 0;

  await db.$transaction(
    async (tx) => {
      const touched = new Set<string>();
      for (const c of contracts) {
        const mine = existing.filter((i) => i.userId === c.userId);
        if (mine.some((i) => i.items.some((it) => it.contractId === c.id && it.category === "RENT"))) {
          skipped++;
          continue;
        }
        const openDraft = mine.find((i) => i.status === "DRAFT");
        if (!openDraft && mine.length) {
          skipped++; // the member's invoice for this month is already issued
          continue;
        }
        const inv = openDraft ?? (await tx.invoice.create({ data: { branchId: opts.branchId, userId: c.userId, number: draftNumber(), periodStart: start, periodEnd: end } }));
        if (!openDraft) {
          created++;
          existing.push({ ...inv, items: [] });
        } else added++;

        const from = c.startDate > start ? c.startDate : start;
        const to = c.endDate && c.endDate < end ? c.endDate : end;
        const amount = prorate(c.monthlyPrice, from, to, start, end);
        if (amount <= 0n) continue;
        const [fa, en] = rentTitles[c.space.type];
        const partial = from > start || to < end;
        await tx.invoiceItem.create({
          data: {
            invoiceId: inv.id,
            category: "RENT",
            title: c.space.type === "PRIVATE_OFFICE" ? `${fa} ${c.seats.toLocaleString("fa-IR")} نفره` : fa,
            titleEn: c.space.type === "PRIVATE_OFFICE" ? `${en} (${c.seats} seats)` : en,
            date: start,
            quantity: 1,
            unitPrice: amount,
            amount,
            contractId: c.id,
            description: `${c.space.code} · ${toJalaliInput(from)} تا ${toJalaliInput(to)}${partial ? " (بخشی از ماه)" : ""}`,
            createdById: opts.actorId,
          },
        });
        existing.find((i) => i.id === inv.id)?.items.push({ contractId: c.id, category: "RENT" });
        touched.add(inv.id);
      }
      for (const id of touched) await recalcInvoice(tx, id);
      await audit(tx, { userId: opts.actorId, action: "invoice.generate", entity: "Branch", entityId: opts.branchId, after: { period: `${opts.jy}/${opts.jm}`, created, added, skipped } });
    },
    { timeout: 60_000 },
  );
  return { created, added, skipped };
}

/** Next number like THR-1405-00012, under a lock on the branch row so two approvals never collide. */
async function nextNumber(tx: Tx, branchId: string, issue: Date): Promise<string> {
  await tx.$queryRaw`SELECT id FROM "Branch" WHERE id = ${branchId} FOR UPDATE`;
  const branch = await tx.branch.findUniqueOrThrow({ where: { id: branchId }, select: { code: true } });
  const year = jalaliYear(issue);
  const prefix = `${branch.code}-${year}-`;
  const last = await tx.invoice.findFirst({ where: { number: { startsWith: prefix } }, orderBy: { number: "desc" }, select: { number: true } });
  const seq = last ? Number(last.number.slice(prefix.length)) + 1 : 1;
  return invoiceNumber(branch.code, year, seq);
}

export type ApproveResult = { ok: true; number: string } | { ok: false; error: string };

/** Draft → sent: final number, issue and due dates, carried balance, then the "invoice issued" SMS. */
export async function approveInvoice(invoiceId: string, actorId: string, now = new Date()): Promise<ApproveResult> {
  const result = await db.$transaction(async (tx) => {
    const inv = await tx.invoice.findUnique({ where: { id: invoiceId }, include: { branch: true, user: true, items: { select: { id: true } } } });
    if (!inv || inv.status !== "DRAFT") return { ok: false as const, error: "فقط پیش‌نویس قابل تأیید است." };
    if (!inv.items.length || inv.total <= 0n) return { ok: false as const, error: "فاکتور بدون آیتم یا با مبلغ صفر قابل تأیید نیست." };
    const open = await tx.invoice.findMany({ where: { userId: inv.userId, status: { in: [...OPEN_STATUSES] }, id: { not: inv.id } }, select: { total: true, paidAmount: true } });
    const previousBalance = open.reduce((s, i) => s + (i.total - i.paidAmount), 0n);
    const number = await nextNumber(tx, inv.branchId, now);
    const after = await tx.invoice.update({
      where: { id: inv.id },
      data: { number, status: "SENT", issueDate: now, dueDate: new Date(now.getTime() + inv.branch.paymentTermDays * 86_400_000), previousBalance, approvedAt: now, sentAt: now },
    });
    await audit(tx, { userId: actorId, action: "invoice.approve", entity: "Invoice", entityId: inv.id, before: { status: inv.status, number: inv.number }, after: { status: after.status, number, total: after.total } });
    return { ok: true as const, number, mobile: inv.user.mobile, total: after.total, due: after.dueDate! };
  });
  if (!result.ok) return result;
  await sendSms({ kind: "INVOICE_ISSUED", to: result.mobile, invoiceId, tag: "issued", body: smsText.invoiceIssued(result.number, result.total, result.due) }).catch(() => {});
  return { ok: true, number: result.number };
}

/** Cancels an issued or draft invoice with a reason. Invoices with payments cannot be cancelled. */
export async function voidInvoice(invoiceId: string, reason: string, actorId: string) {
  return db.$transaction(async (tx) => {
    const inv = await tx.invoice.findUnique({ where: { id: invoiceId } });
    if (!inv || inv.status === "CANCELLED") return { ok: false as const, error: "فاکتور قابل ابطال نیست." };
    if (inv.paidAmount > 0n) return { ok: false as const, error: "این فاکتور پرداخت دارد؛ اول پرداخت را برگردانید." };
    const after = await tx.invoice.update({ where: { id: inv.id }, data: { status: "CANCELLED", notes: [inv.notes, `ابطال: ${reason}`].filter(Boolean).join("\n") } });
    await audit(tx, { userId: actorId, action: "invoice.void", entity: "Invoice", entityId: inv.id, before: { status: inv.status }, after: { status: after.status }, reason });
    return { ok: true as const };
  });
}

/** Corrective invoice: cancels the original and opens a new draft with the same lines to edit. */
export async function reissueInvoice(invoiceId: string, reason: string, actorId: string) {
  return db.$transaction(async (tx) => {
    const inv = await tx.invoice.findUnique({ where: { id: invoiceId }, include: { items: true } });
    if (!inv || inv.status === "DRAFT" || inv.status === "CANCELLED") return { ok: false as const, error: "فقط فاکتور صادرشده قابل اصلاح است." };
    if (inv.paidAmount > 0n) return { ok: false as const, error: "این فاکتور پرداخت دارد؛ اول پرداخت را برگردانید." };
    await tx.invoice.update({ where: { id: inv.id }, data: { status: "CANCELLED", notes: [inv.notes, `ابطال برای اصلاح: ${reason}`].filter(Boolean).join("\n") } });
    const copy = await tx.invoice.create({
      data: {
        branchId: inv.branchId,
        userId: inv.userId,
        number: draftNumber(),
        periodStart: inv.periodStart,
        periodEnd: inv.periodEnd,
        notes: `اصلاحیه‌ی فاکتور ${inv.number}`,
        items: {
          create: inv.items.map((it) => ({
            category: it.category, title: it.title, titleEn: it.titleEn, date: it.date, quantity: it.quantity, unitPrice: it.unitPrice,
            amount: it.amount, taxable: it.taxable, description: it.description, contractId: it.contractId, createdById: actorId,
          })),
        },
      },
    });
    await recalcInvoice(tx, copy.id);
    await audit(tx, { userId: actorId, action: "invoice.reissue", entity: "Invoice", entityId: inv.id, after: { replacedBy: copy.id }, reason });
    return { ok: true as const, id: copy.id };
  });
}

/**
 * Adds a charge. On a draft it goes on that invoice; on an issued one it moves to the member's
 * draft for the following month (issued invoices never change).
 */
export async function addCharge(invoiceId: string, item: Omit<Prisma.InvoiceItemCreateManyInput, "invoiceId">, actorId: string) {
  return db.$transaction(async (tx) => {
    const inv = await tx.invoice.findUniqueOrThrow({ where: { id: invoiceId } });
    let target = inv;
    if (inv.status !== "DRAFT") {
      const [jy, jm] = addJalaliMonths(...jalaliMonthOf(inv.periodStart), 1);
      target = await draftFor(tx, { userId: inv.userId, branchId: inv.branchId, jy, jm });
    }
    const created = await tx.invoiceItem.create({ data: { ...item, invoiceId: target.id, createdById: actorId } });
    await recalcInvoice(tx, target.id);
    await audit(tx, { userId: actorId, action: "invoice.item.add", entity: "Invoice", entityId: target.id, after: { title: created.title, amount: created.amount, movedFrom: target.id !== inv.id ? inv.id : undefined } });
    return { targetId: target.id, moved: target.id !== inv.id };
  });
}

export async function removeCharge(itemId: string, actorId: string) {
  return db.$transaction(async (tx) => {
    const item = await tx.invoiceItem.findUnique({ where: { id: itemId }, include: { invoice: { select: { id: true, status: true } } } });
    if (!item || item.invoice.status !== "DRAFT") return { ok: false as const, error: "فقط آیتم‌های پیش‌نویس حذف می‌شوند." };
    await tx.invoiceItem.delete({ where: { id: itemId } });
    await recalcInvoice(tx, item.invoice.id);
    await audit(tx, { userId: actorId, action: "invoice.item.remove", entity: "Invoice", entityId: item.invoice.id, before: { title: item.title, amount: item.amount } });
    return { ok: true as const, invoiceId: item.invoice.id };
  });
}

/** Admin forgives the late fee (with a reason); the nightly job will not add it again. */
export async function waiveLateFee(invoiceId: string, reason: string, actorId: string) {
  return db.$transaction(async (tx) => {
    const inv = await tx.invoice.findUnique({ where: { id: invoiceId }, include: { items: { where: { category: "LATE_FEE" } } } });
    if (!inv || inv.status === "DRAFT" || inv.status === "CANCELLED") return { ok: false as const, error: "این فاکتور جریمه‌ای برای بخشش ندارد." };
    const before = inv.lateFeeAmount;
    await tx.invoiceItem.deleteMany({ where: { invoiceId, category: "LATE_FEE" } });
    await tx.invoice.update({ where: { id: invoiceId }, data: { lateFeeWaived: true } });
    const after = await recalcInvoice(tx, invoiceId);
    if (after.paidAmount >= after.total && after.total > 0n) await tx.invoice.update({ where: { id: invoiceId }, data: { status: "PAID", paidAt: new Date() } });
    await audit(tx, { userId: actorId, action: "latefee.waive", entity: "Invoice", entityId: invoiceId, before: { lateFee: before }, after: { lateFee: 0n }, reason });
    return { ok: true as const };
  });
}
