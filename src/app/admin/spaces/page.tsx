import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import type { SpaceType } from "@prisma/client";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { formatMoney, fullName } from "@/lib/format";
import { Badge, Card, LinkButton, Loading, PageHeader, Table, Toolbar, fa } from "@/components/ui";
import { LinkTabs } from "@/components/tabs";
import { one } from "@/components/pager";
import { spaceTypeLabel, spaceTypes } from "./labels";

export default function SpacesPage(props: PageProps<"/admin/spaces">) {
  return (
    <>
      <PageHeader title="فضاها" action={<LinkButton href="/admin/spaces/new" icon={<Plus />}>فضای جدید</LinkButton>} />
      <Suspense fallback={<Loading />}>
        <Spaces searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function Spaces({ searchParams }: { searchParams: PageProps<"/admin/spaces">["searchParams"] }) {
  const admin = await requireAdmin();
  const t = one((await searchParams).type) as SpaceType | undefined;
  const type = t && spaceTypes.includes(t) ? t : undefined;
  const [groups, spaces] = await Promise.all([
    db.space.groupBy({ by: ["type"], where: branchScope(admin), _count: { _all: true } }),
    db.space.findMany({
    where: { ...branchScope(admin), ...(type ? { type } : {}) },
    include: { contracts: { where: { status: "ACTIVE" }, include: { user: true, company: true } } },
    orderBy: [{ type: "asc" }, { code: "asc" }],
    }),
  ]);
  const count = (t?: SpaceType) => groups.filter((g) => !t || g.type === t).reduce((n, g) => n + g._count._all, 0);

  return (
    <Card flush>
      <Toolbar>
        <LinkTabs
          base="/admin/spaces"
          param="type"
          active={type ?? ""}
          items={[{ value: "", label: "همه", count: count() }, ...spaceTypes.filter((t) => count(t)).map((t) => ({ value: t, label: spaceTypeLabel[t], count: count(t) }))]}
        />
      </Toolbar>
      <Table head={["کد", "نوع", "ظرفیت", "قیمت پایه", "در اختیار", ""]} empty={spaces.length === 0}>
        {spaces.map((s) => {
          const seats = s.contracts.reduce((n, c) => n + c.seats, 0);
          const holders = s.contracts.map((c) => c.company?.brandName ?? fullName(c.user)).join("، ");
          return (
            <tr key={s.id}>
              <td>
                <Link href={`/admin/spaces/${s.id}`} className="font-semibold text-ink hover:text-brand-600" dir="ltr">
                  {s.code}
                </Link>
              </td>
              <td>
                {spaceTypeLabel[s.type]}
                {s.name && <span className="text-xs text-ink-3"> · {s.name}</span>}
              </td>
              <td>
                {s.type === "MEETING_ROOM" ? (
                  `${fa(s.capacity)} نفر`
                ) : (
                  <div className="w-24">
                    <span className="tabular text-[13px]">
                      {fa(seats)} / {fa(s.capacity)}
                    </span>
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-line">
                      <div className={`h-full rounded-full ${seats >= s.capacity ? "bg-brand-600" : "bg-copper"}`} style={{ width: `${Math.min(100, Math.round((seats / s.capacity) * 100))}%` }} />
                    </div>
                  </div>
                )}
              </td>
              <td>{s.type === "MEETING_ROOM" ? (s.hourlyPrice ? `${formatMoney(s.hourlyPrice)} / ساعت` : "نرخ شعبه") : formatMoney(s.basePrice)}</td>
              <td>{holders || "—"}</td>
              <td>{!s.active && <Badge>غیرفعال</Badge>}</td>
            </tr>
          );
        })}
      </Table>
    </Card>
  );
}
