import type { ContractStatus } from "@prisma/client";
import { Badge } from "@/components/ui";

export const contractStatusLabel: Record<ContractStatus, string> = { ACTIVE: "فعال", ENDED: "پایان‌یافته", CANCELLED: "لغوشده" };

export function ContractStatusBadge({ status, endDate, now = new Date() }: { status: ContractStatus; endDate: Date | null; now?: Date }) {
  if (status === "ACTIVE" && endDate && endDate.getTime() - now.getTime() < 30 * 86_400_000) {
    return <Badge tone="amber">{endDate < now ? "سررسید گذشته" : "رو به پایان"}</Badge>;
  }
  return <Badge tone={status === "ACTIVE" ? "green" : "gray"}>{contractStatusLabel[status]}</Badge>;
}
