import { Suspense } from "react";
import Link from "next/link";
import type { SpaceType } from "@prisma/client";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { formatMoney, fullName } from "@/lib/format";
import { Badge, Card, LinkButton, Loading, PageHeader, Table, btnGhostCls, fa, inputCls } from "@/components/ui";
import { one } from "@/components/pager";
import { spaceTypeLabel, spaceTypes } from "./labels";

export default function SpacesPage(props: PageProps<"/admin/spaces">) {
  return (
    <>
      <PageHeader title="فضاها" action={<LinkButton href="/admin/spaces/new">فضای جدید</LinkButton>} />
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
  const spaces = await db.space.findMany({
    where: { ...branchScope(admin), ...(type ? { type } : {}) },
    include: { contracts: { where: { status: "ACTIVE" }, include: { user: true, company: true } } },
    orderBy: [{ type: "asc" }, { code: "asc" }],
  });

  return (
    <Card>
      <form className="mb-4 flex gap-2">
        <select name="type" defaultValue={type ?? ""} className={`${inputCls} w-auto`}>
          <option value="">همه‌ی انواع</option>
          {spaceTypes.map((s) => (
            <option key={s} value={s}>
              {spaceTypeLabel[s]}
            </option>
          ))}
        </select>
        <button className={btnGhostCls}>فیلتر</button>
      </form>
      <Table head={["کد", "نوع", "ظرفیت", "قیمت پایه", "در اختیار", ""]} empty={spaces.length === 0}>
        {spaces.map((s) => {
          const seats = s.contracts.reduce((n, c) => n + c.seats, 0);
          const holders = s.contracts.map((c) => c.company?.brandName ?? fullName(c.user)).join("، ");
          return (
            <tr key={s.id} className="border-t border-brand-50">
              <td className="py-2" dir="ltr">
                <Link href={`/admin/spaces/${s.id}`} className="font-medium text-brand-700 hover:underline">
                  {s.code}
                </Link>
              </td>
              <td>
                {spaceTypeLabel[s.type]}
                {s.name && <span className="text-xs text-brand-400"> · {s.name}</span>}
              </td>
              <td>
                {s.type === "MEETING_ROOM" ? fa(s.capacity) : `${fa(seats)} / ${fa(s.capacity)}`}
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
