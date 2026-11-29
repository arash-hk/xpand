import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { formatJalali, formatMoney, fullName } from "@/lib/format";
import { daysFromNow } from "@/lib/jalali";
import { Avatar, Card, Code, LinkButton, Loading, PageHeader, Table, Toolbar } from "@/components/ui";
import { LinkTabs } from "@/components/tabs";
import { SearchBox } from "@/components/search-box";
import { PAGE_SIZE, Pager, one, pageFrom } from "@/components/pager";
import { spaceTypeLabel } from "@/app/admin/spaces/labels";
import { ContractStatusBadge } from "./status";

export default function ContractsPage(props: PageProps<"/admin/contracts">) {
  return (
    <>
      <PageHeader title="قراردادها" action={<LinkButton href="/admin/contracts/new" icon={<Plus />}>قرارداد جدید</LinkButton>} />
      <Suspense fallback={<Loading />}>
        <Contracts searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

const filters = { active: "فعال", ending: "رو به پایان", ended: "بسته‌شده", all: "همه" } as const;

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

  const filterWhere = (k: keyof typeof filters): Prisma.ContractWhereInput => {
    const w: Prisma.ContractWhereInput = { ...branchScope(admin), ...(q ? { OR: where.OR } : {}) };
    if (k === "active") w.status = "ACTIVE";
    if (k === "ending") Object.assign(w, { status: "ACTIVE", endDate: { lte: daysFromNow(30) } });
    if (k === "ended") w.status = { in: ["ENDED", "CANCELLED"] };
    return w;
  };
  const keys = Object.keys(filters) as (keyof typeof filters)[];
  const countList = await Promise.all(keys.map((k) => db.contract.count({ where: filterWhere(k) })));
  const counts = Object.fromEntries(keys.map((k, i) => [k, countList[i]])) as Record<keyof typeof filters, number>;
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
    <Card flush>
      <Toolbar>
        <LinkTabs base="/admin/contracts" param="filter" active={filter} keep={{ q }} items={Object.entries(filters).map(([k, label]) => ({ value: k, label, count: counts[k as keyof typeof filters] }))} />
        <div className="ms-auto">
          <SearchBox q={q} keep={{ filter }} placeholder="کد فضا، عضو یا برند" />
        </div>
      </Toolbar>
      <Table head={["فضا", "نوع", "صورتحساب به نام", "شروع", "پایان", "ماهانه", "وضعیت"]} empty={contracts.length === 0}>
        {contracts.map((c) => (
          <tr key={c.id}>
            <td>
              <Link href={`/admin/contracts/${c.id}`}>
                <Code>{c.space.code}</Code>
              </Link>
            </td>
            <td className="text-xs">{spaceTypeLabel[c.space.type]}</td>
            <td>
              <Link href={`/admin/contracts/${c.id}`} className="flex items-center gap-2.5">
                <Avatar name={fullName(c.user)} size="sm" />
                <span>
                  <span className="block font-semibold text-ink hover:text-brand-600">{fullName(c.user)}</span>
                  {c.company && <span className="block text-xs text-ink-3">{c.company.brandName}</span>}
                </span>
              </Link>
            </td>
            <td>{formatJalali(c.startDate)}</td>
            <td>{c.endDate ? formatJalali(c.endDate) : "نامحدود"}</td>
            <td className="tabular">{formatMoney(c.monthlyPrice)}</td>
            <td>
              <ContractStatusBadge status={c.status} endDate={c.endDate} />
            </td>
          </tr>
        ))}
      </Table>
      <Pager page={page} total={total} base="/admin/contracts" params={{ q, filter }} label="قرارداد" />
    </Card>
  );
}
