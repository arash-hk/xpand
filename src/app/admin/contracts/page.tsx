import { Suspense } from "react";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { formatJalali, formatMoney, fullName } from "@/lib/format";
import { daysFromNow } from "@/lib/jalali";
import { Card, LinkButton, Loading, PageHeader, Table, btnGhostCls, inputCls } from "@/components/ui";
import { PAGE_SIZE, Pager, one, pageFrom } from "@/components/pager";
import { spaceTypeLabel } from "@/app/admin/spaces/labels";
import { ContractStatusBadge } from "./status";

export default function ContractsPage(props: PageProps<"/admin/contracts">) {
  return (
    <>
      <PageHeader title="قراردادها" action={<LinkButton href="/admin/contracts/new">قرارداد جدید</LinkButton>} />
      <Suspense fallback={<Loading />}>
        <Contracts searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

const filters = { active: "فعال", ending: "رو به پایان (۳۰ روز)", ended: "پایان‌یافته / لغوشده", all: "همه" } as const;

async function Contracts({ searchParams }: { searchParams: PageProps<"/admin/contracts">["searchParams"] }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const f = (one(sp.filter) ?? "active") as keyof typeof filters;
  const filter = f in filters ? f : "active";
  const q = one(sp.q)?.trim();
  const page = pageFrom(sp.page);

  const where: Prisma.ContractWhereInput = { ...branchScope(admin) };
  if (filter === "active") where.status = "ACTIVE";
  if (filter === "ending") Object.assign(where, { status: "ACTIVE", endDate: { lte: daysFromNow(30) } });
  if (filter === "ended") where.status = { in: ["ENDED", "CANCELLED"] };
  if (q) {
    where.OR = [
      { space: { code: { contains: q, mode: "insensitive" } } },
      { user: { OR: [{ firstName: { contains: q, mode: "insensitive" } }, { lastName: { contains: q, mode: "insensitive" } }] } },
      { company: { brandName: { contains: q, mode: "insensitive" } } },
    ];
  }

  const [total, contracts] = await Promise.all([
    db.contract.count({ where }),
    db.contract.findMany({
      where,
      include: { space: true, user: true, company: true },
      orderBy: filter === "ending" ? { endDate: "asc" } : [{ space: { type: "asc" } }, { space: { code: "asc" } }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);

  return (
    <Card>
      <form className="mb-4 flex flex-wrap gap-2" role="search">
        <input name="q" defaultValue={q} placeholder="جستجو: کد فضا، عضو یا برند" className={`${inputCls} max-w-xs`} />
        <select name="filter" defaultValue={filter} className={`${inputCls} w-auto`}>
          {Object.entries(filters).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
        <button className={btnGhostCls}>نمایش</button>
      </form>
      <Table head={["فضا", "نوع", "عضو / برند", "شروع", "پایان", "ماهانه", "وضعیت"]} empty={contracts.length === 0}>
        {contracts.map((c) => (
          <tr key={c.id} className="border-t border-brand-50">
            <td className="py-2" dir="ltr">
              <Link href={`/admin/contracts/${c.id}`} className="font-medium text-brand-700 hover:underline">
                {c.space.code}
              </Link>
            </td>
            <td className="text-xs">{spaceTypeLabel[c.space.type]}</td>
            <td>
              {fullName(c.user)}
              {c.company && <span className="text-xs text-brand-400"> · {c.company.brandName}</span>}
            </td>
            <td>{formatJalali(c.startDate)}</td>
            <td>{c.endDate ? formatJalali(c.endDate) : "نامحدود"}</td>
            <td>{formatMoney(c.monthlyPrice)}</td>
            <td>
              <ContractStatusBadge status={c.status} endDate={c.endDate} />
            </td>
          </tr>
        ))}
      </Table>
      <Pager page={page} total={total} base="/admin/contracts" params={{ q, filter }} />
    </Card>
  );
}
