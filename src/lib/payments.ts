// Payments: admin-recorded (confirmed at once), member-reported (pending until an admin confirms),
// and gateway (confirmed after server-side verify). Every confirmed payment snapshots the
// free-market USD rate at the moment the money moved (paidAt), not when it was entered.
import type { PaymentMethod, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { deriveStatus } from "@/lib/billing";
import { rateAt, toUsd } from "@/lib/rates";
import { sendSms } from "@/lib/sms";
import { smsText } from "@/lib/sms-templates";

type Tx = Prisma.TransactionClient;
const OPEN = ["SENT", "PARTIALLY_PAID", "OVERDUE", "APPROVED"] as const;

/**
 * Splits an amount over invoices: the chosen ones first (in the given order), then the member's
 * other open invoices oldest first. Whatever is left stays on the payment as account credit.
 */
export async function planAllocation(tx: Tx | typeof db, userId: string, amount: bigint, preferred: string[] = []) {
  const open = await tx.invoice.findMany({ where: { userId, status: { in: [...OPEN] } }, orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }], select: { id: true, total: true, paidAmount: true } });
  const ordered = [...preferred.map((id) => open.find((i) => i.id === id)).filter((i): i is (typeof open)[number] => !!i), ...open.filter((i) => !preferred.includes(i.id))];
  const plan: { invoiceId: string; amount: bigint }[] = [];
  let left = amount;
  for (const inv of ordered) {
    if (left <= 0n) break;
    const due = inv.total - inv.paidAmount;
    if (due <= 0n) continue;
    const part = due < left ? due : left;
    plan.push({ invoiceId: inv.id, amount: part });
    left -= part;
  }
  return { plan, credit: left };
}

/** Applies a confirmed payment's allocations to its invoices (paid amount and status). */
async function applyAllocations(tx: Tx, paymentId: string, paidAt: Date) {
  const allocs = await tx.paymentAllocation.findMany({ where: { paymentId } });
  for (const a of allocs) {
    const inv = await tx.invoice.findUniqueOrThrow({ where: { id: a.invoiceId } });
    const paidAmount = inv.paidAmount + a.amount;
    const status = deriveStatus({ status: inv.status, total: inv.total, paidAmount, dueDate: inv.dueDate, asOf: new Date() });
    await tx.invoice.update({ where: { id: inv.id }, data: { paidAmount, status, paidAt: status === "PAID" ? paidAt : inv.paidAt } });
  }
}

async function usdSnapshot(paidAt: Date, amount: bigint) {
  const r = await rateAt(paidAt);
  return r ? { usdRate: r.rate, usdAmount: toUsd(amount, r.rate), rateSource: r.source } : {};
}

async function notifyReceived(paymentId: string) {
  const p = await db.payment.findUnique({ where: { id: paymentId }, include: { user: { select: { mobile: true } }, allocations: { include: { invoice: { select: { number: true } } } } } });
  if (!p) return;
  const numbers = p.allocations.map((a) => a.invoice.number);
  await sendSms({ kind: "PAYMENT_RECEIVED", to: p.user.mobile, invoiceId: p.allocations[0]?.invoiceId, tag: `payment:${p.id}`, body: smsText.paymentReceived(p.amount, numbers) }).catch(() => {});
}

export type PaymentInput = {
  userId: string;
  branchId: string;
  amount: bigint;
  method: PaymentMethod;
  paidAt: Date;
  reference?: string | null;
  bankName?: string | null;
  receiptUrl?: string | null;
  invoiceIds?: string[];
};

/** Admin enters a payment they already see in the bank: confirmed immediately. */
export async function recordPayment(input: PaymentInput, actorId: string) {
  const snap = await usdSnapshot(input.paidAt, input.amount);
  const id = await db.$transaction(async (tx) => {
    const { plan, credit } = await planAllocation(tx, input.userId, input.amount, input.invoiceIds);
    const p = await tx.payment.create({
      data: {
        branchId: input.branchId, userId: input.userId, amount: input.amount, method: input.method, status: "CONFIRMED", paidAt: input.paidAt,
        reference: input.reference, bankName: input.bankName, receiptUrl: input.receiptUrl, submittedById: actorId, confirmedById: actorId, confirmedAt: new Date(), ...snap,
        allocations: { create: plan },
      },
    });
    await applyAllocations(tx, p.id, input.paidAt);
    await audit(tx, { userId: actorId, action: "payment.record", entity: "Payment", entityId: p.id, after: { amount: input.amount, method: input.method, allocations: plan, credit } });
    return p.id;
  });
  await notifyReceived(id);
  return id;
}

/** Member reports a transfer: pending until an admin checks the bank. */
export async function reportPayment(input: PaymentInput, actorId: string) {
  return db.$transaction(async (tx) => {
    const { plan } = await planAllocation(tx, input.userId, input.amount, input.invoiceIds);
    const p = await tx.payment.create({
      data: {
        branchId: input.branchId, userId: input.userId, amount: input.amount, method: input.method, status: "PENDING", paidAt: input.paidAt,
        reference: input.reference, bankName: input.bankName, receiptUrl: input.receiptUrl, submittedById: actorId, allocations: { create: plan },
      },
    });
    await audit(tx, { userId: actorId, action: "payment.report", entity: "Payment", entityId: p.id, after: { amount: input.amount, allocations: plan } });
    return p.id;
  });
}

export async function confirmPayment(paymentId: string, actorId: string | null) {
  const p = await db.payment.findUnique({ where: { id: paymentId } });
  if (!p || p.status !== "PENDING") return { ok: false as const, error: "این پرداخت در انتظار تأیید نیست." };
  const snap = await usdSnapshot(p.paidAt, p.amount);
  await db.$transaction(async (tx) => {
    // Re-plan: invoices may have been paid another way since the member reported this.
    const preferred = (await tx.paymentAllocation.findMany({ where: { paymentId } })).map((a) => a.invoiceId);
    await tx.paymentAllocation.deleteMany({ where: { paymentId } });
    const { plan, credit } = await planAllocation(tx, p.userId, p.amount, preferred);
    if (plan.length) await tx.paymentAllocation.createMany({ data: plan.map((a) => ({ ...a, paymentId })) });
    const updated = await tx.payment.updateMany({ where: { id: paymentId, status: "PENDING" }, data: { status: "CONFIRMED", confirmedById: actorId, confirmedAt: new Date(), ...snap } });
    if (updated.count !== 1) throw new Error("already handled");
    await applyAllocations(tx, paymentId, p.paidAt);
    await audit(tx, { userId: actorId, action: "payment.confirm", entity: "Payment", entityId: paymentId, before: { status: "PENDING" }, after: { status: "CONFIRMED", allocations: plan, credit } });
  });
  await notifyReceived(paymentId);
  return { ok: true as const };
}

export async function rejectPayment(paymentId: string, reason: string, actorId: string) {
  const p = await db.payment.findUnique({ where: { id: paymentId }, include: { user: { select: { mobile: true } } } });
  if (!p || p.status !== "PENDING") return { ok: false as const, error: "این پرداخت در انتظار تأیید نیست." };
  await db.$transaction(async (tx) => {
    await tx.payment.update({ where: { id: paymentId }, data: { status: "REJECTED", rejectReason: reason, confirmedById: actorId, confirmedAt: new Date() } });
    await audit(tx, { userId: actorId, action: "payment.reject", entity: "Payment", entityId: paymentId, before: { status: "PENDING" }, after: { status: "REJECTED" }, reason });
  });
  await sendSms({ kind: "PAYMENT_RECEIVED", to: p.user.mobile, tag: `payment-reject:${p.id}`, body: smsText.paymentRejected(p.amount, reason) }).catch(() => {});
  return { ok: true as const };
}
