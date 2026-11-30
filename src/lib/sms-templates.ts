// SMS texts in one place. Real providers need pre-approved templates on a service line;
// keep variables in the same order so each text maps 1:1 to a template id later.
import { toJalaliInput } from "@/lib/jalali";

const toman = (rial: bigint) => (rial / 10n).toLocaleString("fa-IR");

export const smsText = {
  invoiceIssued: (number: string, total: bigint, due: Date) => `فاکتور ${number} به مبلغ ${toman(total)} تومان صادر شد. سررسید: ${toJalaliInput(due)}. اکسپند`,
  dueSoon: (number: string, days: number, remaining: bigint) =>
    days === 0
      ? `یادآوری: امروز سررسید فاکتور ${number} است. مانده: ${toman(remaining)} تومان. اکسپند`
      : `یادآوری: ${days.toLocaleString("fa-IR")} روز تا سررسید فاکتور ${number} مانده است. مبلغ: ${toman(remaining)} تومان. اکسپند`,
  overdue: (number: string, days: number, remaining: bigint, lateFee: boolean) =>
    `فاکتور ${number} ${days.toLocaleString("fa-IR")} روز از سررسید گذشته است. مانده: ${toman(remaining)} تومان.${lateFee ? " روزانه ۱٪ جریمه دیرکرد اضافه می‌شود." : ""} اکسپند`,
  manualOverdue: (count: number, remaining: bigint) =>
    `اکسپند: ${count.toLocaleString("fa-IR")} فاکتور معوق به مبلغ ${toman(remaining)} تومان دارید. لطفاً پرداخت را انجام دهید یا با پذیرش تماس بگیرید.`,
  paymentReceived: (amount: bigint, invoiceNumbers: string[]) =>
    `پرداخت ${toman(amount)} تومان${invoiceNumbers.length ? ` برای فاکتور ${invoiceNumbers.join("، ")}` : ""} ثبت شد. سپاس. اکسپند`,
  paymentRejected: (amount: bigint, reason: string) => `پرداخت اعلام‌شده‌ی ${toman(amount)} تومان تأیید نشد: ${reason}. لطفاً با پذیرش تماس بگیرید. اکسپند`,
  bookingApproved: (room: string, start: Date, from: string, to: string, guest: boolean) =>
    `رزرو ${room} برای ${toJalaliInput(start)} ساعت ${from} تا ${to} تأیید شد.${guest ? " هزینه در محل دریافت می‌شود." : " هزینه به فاکتور شما اضافه شد."} اکسپند`,
  bookingRejected: (reason: string) => `درخواست رزرو اتاق جلسات تأیید نشد: ${reason}. اکسپند`,
  bookingReminder: (room: string, from: string) => `یادآوری: رزرو ${room} ساعت ${from} امروز. اکسپند`,
  lateFeeApplied: (number: string) => `جریمه دیرکرد به فاکتور ${number} اضافه شد. برای جلوگیری از افزایش، لطفاً پرداخت کنید. اکسپند`,
};
