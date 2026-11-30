import type { InvoiceStatus, ItemCategory } from "@prisma/client";
import { Badge, type Tone } from "@/components/ui";

export const invoiceStatus: Record<InvoiceStatus, [string, Tone]> = {
  DRAFT: ["پیش‌نویس", "gray"],
  APPROVED: ["تأییدشده", "brand"],
  SENT: ["ارسال‌شده", "brand"],
  PARTIALLY_PAID: ["پرداخت ناقص", "amber"],
  PAID: ["پرداخت‌شده", "green"],
  OVERDUE: ["معوق", "red"],
  CANCELLED: ["باطل‌شده", "gray"],
};

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const [label, tone] = invoiceStatus[status];
  return <Badge tone={tone}>{label}</Badge>;
}

export const categoryLabel: Record<ItemCategory, string> = {
  RENT: "اجاره",
  MEETING_ROOM: "اتاق جلسات",
  FOOD_DRINK: "خوراکی و نوشیدنی",
  PRINT: "پرینت",
  LATE_FEE: "جریمه دیرکرد",
  OTHER: "سایر",
};
