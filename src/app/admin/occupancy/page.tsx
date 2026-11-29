import { Suspense } from "react";
import Link from "next/link";
import type { SpaceType } from "@prisma/client";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { formatJalali, fullName } from "@/lib/format";
import { spaceState, type SpaceState } from "@/lib/occupancy";
import { Card, Loading, PageHeader, fa } from "@/components/ui";
import { spaceTypeLabel } from "@/app/admin/spaces/labels";

export default function OccupancyPage() {
  return (
    <>
      <PageHeader title="وضعیت فضاها" sub="بر اساس قراردادهای فعال امروز" />
      <Suspense fallback={<Loading />}>
        <Occupancy />
      </Suspense>
    </>
  );
}

const order: SpaceType[] = ["PRIVATE_OFFICE", "DEDICATED_DESK", "HOT_DESK", "VIRTUAL_OFFICE"];
const tile: Record<SpaceState, string> = {
  free: "border-emerald-200 bg-emerald-50 text-emerald-800",
  partial: "border-amber-200 bg-amber-50 text-amber-900",
  full: "border-brand-200 bg-brand-50 text-brand-800",
};
const legend: Record<SpaceState, string> = { free: "خالی", partial: "نیمه‌پر", full: "پر" };

async function Occupancy() {
  const admin = await requireAdmin();
  const now = new Date();
  const soon = new Date(now.getTime() + 30 * 86_400_000);
  const spaces = await db.space.findMany({
    where: { ...branchScope(admin), active: true, type: { in: order } },
    include: {
      contracts: {
        where: { status: "ACTIVE", startDate: { lte: now }, OR: [{ endDate: null }, { endDate: { gte: now } }] },
        include: { user: true, company: true },
      },
    },
    orderBy: { code: "asc" },
  });

  const groups = order
    .map((type) => {
      const list = spaces.filter((s) => s.type === type).map((s) => {
        const used = s.contracts.reduce((n, c) => n + c.seats, 0);
        return { ...s, used, state: type === "VIRTUAL_OFFICE" ? (used ? "full" : "free") as SpaceState : spaceState(used, s.capacity) };
      });
      const capacity = list.reduce((n, s) => n + s.capacity, 0);
      const used = list.reduce((n, s) => n + Math.min(s.used, s.capacity), 0);
      return { type, list, capacity, used };
    })
    .filter((g) => g.list.length);

  const seatTotal = groups.filter((g) => g.type !== "VIRTUAL_OFFICE").reduce((a, g) => ({ c: a.c + g.capacity, u: a.u + g.used }), { c: 0, u: 0 });
  const pct = (u: number, c: number) => (c ? Math.round((u / c) * 100) : 0);

  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <div className="text-xs text-brand-500">اشغال کل صندلی‌ها</div>
          <div className="mt-2 text-2xl font-bold text-brand-700">{fa(pct(seatTotal.u, seatTotal.c))}٪</div>
          <div className="mt-1 text-xs text-brand-400">
            {fa(seatTotal.u)} از {fa(seatTotal.c)} صندلی
          </div>
        </Card>
        {groups
          .filter((g) => g.type !== "VIRTUAL_OFFICE")
          .map((g) => (
            <Card key={g.type}>
              <div className="text-xs text-brand-500">{spaceTypeLabel[g.type]}</div>
              <div className="mt-2 text-2xl font-bold text-brand-700">{fa(pct(g.used, g.capacity))}٪</div>
              <div className="mt-1 text-xs text-brand-400">
                {fa(g.capacity - g.used)} صندلی خالی · {fa(g.list.filter((s) => s.state === "free").length)} واحد خالی
              </div>
            </Card>
          ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-4 text-xs text-brand-600">
        {(Object.keys(legend) as SpaceState[]).map((s) => (
          <span key={s} className="flex items-center gap-1">
            <span className={`inline-block size-3 rounded border ${tile[s]}`} /> {legend[s]}
          </span>
        ))}
        <span className="flex items-center gap-1">
          <span className="inline-block size-3 rounded border-2 border-amber-500" /> قرارداد تا ۳۰ روز آینده تمام می‌شود
        </span>
      </div>

      {groups.map((g) => (
        <Card key={g.type} className="mt-4">
          <h2 className="mb-3 font-semibold text-brand-700">
            {spaceTypeLabel[g.type]} <span className="text-sm font-normal text-brand-400">({fa(g.list.length)})</span>
          </h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {g.list.map((s) => {
              const ending = s.contracts.find((c) => c.endDate && c.endDate <= soon);
              const holder = s.contracts.map((c) => c.company?.brandName ?? fullName(c.user)).join("، ");
              return (
                <Link
                  key={s.id}
                  href={s.state === "free" ? `/admin/contracts/new?spaceId=${s.id}` : `/admin/spaces/${s.id}`}
                  className={`rounded-xl border p-3 text-xs hover:shadow-sm ${tile[s.state]} ${ending ? "ring-2 ring-amber-500" : ""}`}
                  title={ending?.endDate ? `پایان قرارداد: ${formatJalali(ending.endDate)}` : undefined}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold" dir="ltr">
                      {s.code}
                    </span>
                    {g.type !== "VIRTUAL_OFFICE" && s.capacity > 1 && (
                      <span>
                        {fa(s.used)}/{fa(s.capacity)}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 truncate">{holder || "خالی — ثبت قرارداد"}</div>
                </Link>
              );
            })}
          </div>
        </Card>
      ))}
    </>
  );
}
