import { db } from "@/lib/db";

/** Headline numbers per branch for the super admin's branch list and branch page. */
export async function branchStats(branchIds: string[]) {
  const [spaces, members, overdue, admins] = await Promise.all([
    db.space.findMany({
      where: { branchId: { in: branchIds }, active: true, type: { in: ["HOT_DESK", "DEDICATED_DESK", "PRIVATE_OFFICE"] } },
      select: { branchId: true, capacity: true, contracts: { where: { status: "ACTIVE" }, select: { seats: true } } },
    }),
    db.user.groupBy({ by: ["branchId"], where: { branchId: { in: branchIds }, active: true, role: { in: ["MEMBER", "COMPANY_ADMIN"] } }, _count: { _all: true } }),
    db.invoice.findMany({ where: { branchId: { in: branchIds }, status: "OVERDUE" }, select: { branchId: true, total: true, paidAmount: true } }),
    db.user.groupBy({ by: ["branchId"], where: { branchId: { in: branchIds }, active: true, role: "BRANCH_ADMIN" }, _count: { _all: true } }),
  ]);
  return Object.fromEntries(
    branchIds.map((id) => {
      const s = spaces.filter((x) => x.branchId === id);
      const capacity = s.reduce((n, x) => n + x.capacity, 0);
      const used = s.reduce((n, x) => n + Math.min(x.capacity, x.contracts.reduce((a, c) => a + c.seats, 0)), 0);
      return [
        id,
        {
          capacity,
          used,
          occupancy: capacity ? Math.round((used / capacity) * 100) : 0,
          members: members.find((m) => m.branchId === id)?._count._all ?? 0,
          admins: admins.find((m) => m.branchId === id)?._count._all ?? 0,
          debt: overdue.filter((i) => i.branchId === id).reduce((n, i) => n + (i.total - i.paidAmount), 0n),
        },
      ];
    }),
  );
}
