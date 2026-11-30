import type { BookingStatus } from "@prisma/client";
import { Badge, type Tone } from "@/components/ui";

const map: Record<BookingStatus, [string, Tone]> = {
  REQUESTED: ["در انتظار تأیید", "amber"],
  APPROVED: ["تأییدشده", "green"],
  REJECTED: ["ردشده", "red"],
  CANCELLED: ["لغوشده", "gray"],
  COMPLETED: ["برگزار شد", "brand"],
};

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const [label, tone] = map[status];
  return <Badge tone={tone}>{label}</Badge>;
}
