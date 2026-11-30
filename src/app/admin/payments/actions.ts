"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { FieldError, text, toFormState, type FormState } from "@/lib/forms";
import { readPaymentFields } from "@/lib/payment-form";
import { confirmPayment, recordPayment, rejectPayment } from "@/lib/payments";

/** Admin records a payment seen in the bank. `invoiceId` set = paying that invoice first. */
export async function recordPaymentAction(invoiceId: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const scope = branchScope(admin);
  let target: string;
  try {
    let userId: string;
    let branchId: string;
    if (invoiceId) {
      const inv = await db.invoice.findFirst({ where: { id: invoiceId, ...scope }, select: { userId: true, branchId: true } });
      if (!inv) return { error: "فاکتور پیدا نشد." };
      ({ userId, branchId } = inv);
    } else {
      const picked = text(fd, "userId", { required: "عضو را انتخاب کنید" })!;
      const user = await db.user.findFirst({ where: { id: picked, ...scope }, select: { id: true, branchId: true } });
      if (!user?.branchId) throw new FieldError("userId", "عضو پیدا نشد");
      userId = user.id;
      branchId = user.branchId;
    }
    const f = await readPaymentFields(fd, `payments/${userId}`);
    await recordPayment({ ...f, userId, branchId, invoiceIds: invoiceId ? [invoiceId, ...f.invoiceIds] : f.invoiceIds }, admin.id);
    target = invoiceId ? `/admin/invoices/${invoiceId}` : "/admin/payments?status=confirmed";
  } catch (e) {
    return toFormState(e);
  }
  revalidatePath("/admin/payments");
  if (invoiceId) {
    revalidatePath(target);
    return { ok: "پرداخت ثبت شد و پیامک رسید برای عضو رفت." };
  }
  redirect(target);
}

export async function confirmAction(id: string) {
  const admin = await requireAdmin();
  if (!(await db.payment.findFirst({ where: { id, ...branchScope(admin) }, select: { id: true } }))) return;
  await confirmPayment(id, admin.id);
  revalidatePath("/admin/payments");
}

export async function rejectAction(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  if (!(await db.payment.findFirst({ where: { id, ...branchScope(admin) }, select: { id: true } }))) return { error: "پرداخت پیدا نشد." };
  try {
    const reason = text(fd, "reason", { required: "دلیل رد را بنویسید", max: 200 })!;
    const r = await rejectPayment(id, reason, admin.id);
    if (!r.ok) return { error: r.error };
  } catch (e) {
    return toFormState(e);
  }
  revalidatePath("/admin/payments");
  return { ok: "رد شد." };
}
