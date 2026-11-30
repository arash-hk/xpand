"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireMember } from "@/lib/auth";
import { FieldError, toFormState, tomanToRial, type FormState } from "@/lib/forms";
import { readPaymentFields } from "@/lib/payment-form";
import { reportPayment } from "@/lib/payments";
import { startOnlinePayment } from "@/lib/gateway";

async function myInvoice(invoiceId: string) {
  const me = await requireMember();
  const inv = await db.invoice.findFirst({ where: { id: invoiceId, userId: me.id, status: { in: ["SENT", "PARTIALLY_PAID", "OVERDUE"] } }, select: { id: true, branchId: true } });
  return { me, inv };
}

export async function payOnlineAction(invoiceId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const { me, inv } = await myInvoice(invoiceId);
  if (!inv) return { error: "این فاکتور قابل پرداخت نیست." };
  let url: string;
  try {
    const amount = tomanToRial(fd, "amount", { required: true });
    const r = await startOnlinePayment({ userId: me.id, invoiceId: inv.id, amount, appUrl: process.env.APP_URL ?? "http://localhost:3000" });
    if (!r.ok) throw new FieldError("amount", r.error);
    url = r.redirectUrl;
  } catch (e) {
    return toFormState(e);
  }
  redirect(url);
}

export async function reportTransferAction(invoiceId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const { me, inv } = await myInvoice(invoiceId);
  if (!inv) return { error: "این فاکتور قابل پرداخت نیست." };
  try {
    const f = await readPaymentFields(fd, `payments/${me.id}`, { receiptRequired: true });
    await reportPayment({ ...f, userId: me.id, branchId: inv.branchId, invoiceIds: [inv.id] }, me.id);
  } catch (e) {
    return toFormState(e);
  }
  revalidatePath(`/panel/invoices/${invoiceId}`);
  revalidatePath("/panel/invoices");
  return { ok: "رسید ثبت شد. بعد از تأیید ادمین، پیامک تأیید برایتان می‌آید. تا آن موقع جریمه‌ی دیرکرد اضافه نمی‌شود." };
}
