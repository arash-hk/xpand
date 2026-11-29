import { Suspense } from "react";
import Link from "next/link";
import type { SpaceType } from "@prisma/client";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { formatJalali, fullName } from "@/lib/format";
import { spaceState, type SpaceState } from "@/lib/occupancy";
import { Card, PageHeader, StatCard, fa } from "@/components/ui";
import { GridSkeleton, StatsSkeleton } from "@/components/skeleton";
import { Armchair, DoorOpen, LayoutGrid } from "lucide-react";
import { spaceTypeLabel } from "@/app/admin/spaces/labels";

export default function OccupancyPage() {
  return (
    <>
      <PageHeader title="وضعیت فضاها" sub="بر اساس قراردادهای فعال امروز" />
      <Suspense fallback={<><StatsSkeleton /><div className="mt-6"><GridSkeleton /></div></>}>
        <Occupancy />
      </Suspense>
    </>
  );
}

const order: SpaceType[] = ["PRIVATE_OFFICE", "DEDICATED_DESK", "HOT_DESK", "VIRTUAL_OFFICE"];
// Free tiles are dashed and invite a new contract; full ones are the quiet default.
const tile: Record<SpaceState, string> = {
  free: "border-dashed border-success/40 bg-success-bg/60 text-success hover:bg-success-bg",
  partial: "border-warning/30 bg-warning-bg/70 text-warning hover:bg-warning-bg",
  full: "border-line bg-surface text-ink hover:border-line-strong",
};
const dot: Record<SpaceState, string> = { free: "bg-success", partial: "bg-warning", full: "bg-brand-600" };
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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="اشغال کل صندلی‌ها" value={`${fa(pct(seatTotal.u, seatTotal.c))}٪`} note={`${fa(seatTotal.u)} از ${fa(seatTotal.c)}`} icon={<LayoutGrid />} />
        {groups
          .filter((g) => g.type !== "VIRTUAL_OFFICE")
          .map((g) => (
            <StatCard
              key={g.type}
              label={spaceTypeLabel[g.type]}
              value={`${fa(pct(g.used, g.capacity))}٪`}
              note={g.capacity - g.used ? `${fa(g.capacity - g.used)} صندلی خالی` : "پر"}
              noteTone={g.capacity - g.used ? "green" : "gray"}
              icon={g.type === "PRIVATE_OFFICE" ? <DoorOpen /> : <Armchair />}
              iconTone="copper"
            />
          ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs text-ink-2">
        {(Object.keys(legend) as SpaceState[]).map((s) => (
          <span key={s} className="flex items-center gap-1.5">
            <span className={`size-2 rounded-full ${dot[s]}`} /> {legend[s]}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-copper ring-2 ring-copper/30" /> قرارداد تا ۳۰ روز آینده تمام می‌شود
        </span>
      </div>

      {groups.map((g) => (
        <Card key={g.type} className="mt-4">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-ink">
            {spaceTypeLabel[g.type]}
            <span className="rounded-full bg-canvas px-2 py-0.5 text-xs font-semibold text-ink-2 tabular">{fa(g.list.length)}</span>
          </h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {g.list.map((s) => {
              const ending = s.contracts.find((c) => c.endDate && c.endDate <= soon);
              const holder = s.contracts.map((c) => c.company?.brandName ?? fullName(c.user)).join("، ");
              return (
                <Link
                  key={s.id}
                  href={s.state === "free" ? `/admin/contracts/new?spaceId=${s.id}` : `/admin/spaces/${s.id}`}
                  className={`group relative rounded-xl border p-3 text-xs transition ${tile[s.state]} ${ending ? "ring-2 ring-copper/40" : ""}`}
                  title={ending?.endDate ? `پایان قرارداد: ${formatJalali(ending.endDate)}` : undefined}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-semibold" dir="ltr">
                      <span className={`size-1.5 rounded-full ${ending ? "bg-copper" : dot[s.state]}`} />
                      {s.code}
                    </span>
                    {g.type !== "VIRTUAL_OFFICE" && s.capacity > 1 && (
                      <span>
                        {fa(s.used)}/{fa(s.capacity)}
                      </span>
                    )}
                  </div>
                  <div className={`mt-1.5 truncate ${s.state === "full" ? "text-ink-2" : ""}`}>{holder || "خالی · ثبت قرارداد +"}</div>
                  {g.type !== "VIRTUAL_OFFICE" && s.capacity > 1 && (
                    <div className="mt-2 h-1 overflow-hidden rounded-full bg-line">
                      <div className={`h-full rounded-full ${dot[s.state]}`} style={{ width: `${Math.round((Math.min(s.used, s.capacity) / s.capacity) * 100)}%` }} />
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        </Card>
      ))}
    </>
  );
}
