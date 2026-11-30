import type { PaymentMethod, PaymentStatus } from "@prisma/client";
import { Badge, type Tone } from "@/components/ui";

export const methodLabel: Record<PaymentMethod, string> = {
  BANK_TRANSFER: "حواله‌ی بانکی",
  CARD_TO_CARD: "کارت به کارت",
  GATEWAY: "درگاه آنلاین",
  CASH: "نقدی",
  POS: "کارتخوان",
};

const statusMap: Record<PaymentStatus, [string, Tone]> = {
  PENDING: ["در انتظار تأیید", "amber"],
  CONFIRMED: ["تأییدشده", "green"],
  REJECTED: ["ردشده", "red"],
  FAILED: ["ناموفق", "gray"],
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const [label, tone] = statusMap[status];
  return <Badge tone={tone}>{label}</Badge>;
}
