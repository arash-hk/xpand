import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { fullName } from "@/lib/format";
import { Card, Code, LinkButton, Loading, PageHeader, Table, Toolbar, fa } from "@/components/ui";
import { SearchBox } from "@/components/search-box";
import { one } from "@/components/pager";

export default function CompaniesPage(props: PageProps<"/admin/companies">) {
  return (
    <>
      <PageHeader title="برندها" action={<LinkButton href="/admin/companies/new" icon={<Plus />}>برند جدید</LinkButton>} />
      <Suspense fallback={<Loading />}>
        <Companies searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function Companies({ searchParams }: { searchParams: PageProps<"/admin/companies">["searchParams"] }) {
  const admin = await requireAdmin();
  const q = one((await searchParams).q)?.trim();
  const where: Prisma.CompanyWhereInput = {
    ...branchScope(admin),
    ...(q ? { OR: [{ brandName: { contains: q, mode: "insensitive" } }, { legalName: { contains: q, mode: "insensitive" } }] } : {}),
  };
  const companies = await db.company.findMany({
    where,
    include: {
      manager: true,
      _count: { select: { members: { where: { active: true } } } },
      contracts: { where: { status: "ACTIVE" }, include: { space: { select: { code: true } } } },
    },
    orderBy: { brandName: "asc" },
  });

  return (
    <Card flush>
      <Toolbar>
        <SearchBox q={q} placeholder="جستجوی برند یا نام حقوقی" />
        <span className="ms-auto text-xs text-ink-3">{fa(companies.length)} برند</span>
      </Toolbar>
      <Table head={["برند", "نام حقوقی", "مدیر", "اعضا", "فضا"]} empty={companies.length === 0}>
        {companies.map((c) => (
          <tr key={c.id}>
            <td>
              <Link href={`/admin/companies/${c.id}`} className="font-medium text-ink hover:underline">
                {c.brandName}
              </Link>
            </td>
            <td>{c.legalName ?? "—"}</td>
            <td>{c.manager ? fullName(c.manager) : "—"}</td>
            <td>{fa(c._count.members)}</td>
            <td>
              <div className="flex flex-wrap gap-1">{c.contracts.length ? c.contracts.map((k) => <Code key={k.id}>{k.space.code}</Code>) : "—"}</div>
            </td>
          </tr>
        ))}
      </Table>
    </Card>
  );
}
