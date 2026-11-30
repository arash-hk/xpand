// Reads the shared payment fields (admin record form and member report form).
import type { PaymentMethod } from "@prisma/client";
import { FieldError, jalaliDate, text, tomanToRial } from "@/lib/forms";
import { detectType, MAX_UPLOAD_BYTES, saveFile } from "@/lib/storage";

const methods: PaymentMethod[] = ["BANK_TRANSFER", "CARD_TO_CARD", "CASH", "POS"];

export async function readPaymentFields(fd: FormData, folder: string, opts: { receiptRequired?: boolean } = {}) {
  const amount = tomanToRial(fd, "amount", { required: true });
  if (amount <= 0n) throw new FieldError("amount", "مبلغ را وارد کنید");
  const day = jalaliDate(fd, "paidAt", { required: true })!;
  const paidAt = new Date(day.getTime() + 8.5 * 3_600_000); // midday Tehran: keeps the calendar day and the USD rate of that day
  if (paidAt.getTime() > Date.now() + 86_400_000) throw new FieldError("paidAt", "تاریخ پرداخت نمی‌تواند در آینده باشد");
  const method = String(fd.get("method") ?? "BANK_TRANSFER") as PaymentMethod;
  if (!methods.includes(method)) throw new FieldError("method", "روش پرداخت را انتخاب کنید");

  let receiptUrl: string | null = null;
  const file = fd.get("receipt");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_UPLOAD_BYTES) throw new FieldError("receipt", "حجم رسید باید کمتر از ۵ مگابایت باشد");
    const data = Buffer.from(await file.arrayBuffer());
    const type = detectType(data);
    if (!type) throw new FieldError("receipt", "رسید باید عکس (JPG/PNG) یا PDF باشد");
    receiptUrl = await saveFile(folder, type.ext, data);
  } else if (opts.receiptRequired) {
    throw new FieldError("receipt", "تصویر رسید را بارگذاری کنید");
  }

  return {
    amount,
    paidAt,
    method,
    reference: text(fd, "reference", { max: 60 }),
    bankName: text(fd, "bankName", { max: 60 }),
    receiptUrl,
    invoiceIds: fd.getAll("invoiceIds").map(String).filter(Boolean),
  };
}
