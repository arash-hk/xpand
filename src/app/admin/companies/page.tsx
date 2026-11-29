import { Suspense } from "react";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { fullName } from "@/lib/format";
import { Card, LinkButton, Loading, PageHeader, Table, btnGhostCls, fa, inputCls } from "@/components/ui";
import { one } from "@/components/pager";

export default function CompaniesPage(props: PageProps<"/admin/companies">) {
  return (
    <>
      <PageHeader title="برندها" action={<LinkButton href="/admin/companies/new">برند جدید</LinkButton>} />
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
    <Card>
      <form className="mb-4 flex gap-2" role="search">
        <input name="q" defaultValue={q} placeholder="جستجوی برند" className={`${inputCls} max-w-xs`} />
        <button className={btnGhostCls}>جستجو</button>
      </form>
      <Table head={["برند", "نام حقوقی", "مدیر", "اعضا", "فضا"]} empty={companies.length === 0}>
        {companies.map((c) => (
          <tr key={c.id} className="border-t border-brand-50">
            <td className="py-2">
              <Link href={`/admin/companies/${c.id}`} className="font-medium text-brand-700 hover:underline">
                {c.brandName}
              </Link>
            </td>
            <td>{c.legalName ?? "—"}</td>
            <td>{c.manager ? fullName(c.manager) : "—"}</td>
            <td>{fa(c._count.members)}</td>
            <td dir="ltr" className="text-right text-xs">
              {c.contracts.map((k) => k.space.code).join("، ") || "—"}
            </td>
          </tr>
        ))}
      </Table>
    </Card>
  );
}
