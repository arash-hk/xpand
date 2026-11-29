import { Suspense } from "react";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { branchScope, editableRoles, requireAdmin } from "@/lib/auth";
import { fullName } from "@/lib/format";
import { toLatinDigits } from "@/lib/jalali";
import { Badge, Card, LinkButton, Loading, PageHeader, Table, inputCls, btnGhostCls } from "@/components/ui";
import { PAGE_SIZE, Pager, one, pageFrom } from "@/components/pager";
import { roleOptions } from "./member-form";

export default function MembersPage(props: PageProps<"/admin/members">) {
  return (
    <>
      <PageHeader title="اعضا" action={<LinkButton href="/admin/members/new">عضو جدید</LinkButton>} />
      <Suspense fallback={<Loading />}>
        <Members searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function Members({ searchParams }: { searchParams: PageProps<"/admin/members">["searchParams"] }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const q = one(sp.q)?.trim();
  const status = one(sp.status) ?? "active";
  const page = pageFrom(sp.page);

  const where: Prisma.UserWhereInput = {
    ...branchScope(admin),
    role: { in: editableRoles(admin.role) },
    ...(status === "all" ? {} : { active: status === "active" }),
  };
  if (q) {
    const needle = toLatinDigits(q);
    where.OR = [
      { firstName: { contains: q, mode: "insensitive" } },
      { lastName: { contains: q, mode: "insensitive" } },
      { mobile: { contains: needle } },
      { company: { brandName: { contains: q, mode: "insensitive" } } },
    ];
  }
  const [total, members] = await Promise.all([
    db.user.count({ where }),
    db.user.findMany({
      where,
      include: { company: { select: { id: true, brandName: true } }, contracts: { where: { status: "ACTIVE" }, include: { space: { select: { code: true } } } } },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);
  const roleLabel = Object.fromEntries(roleOptions.map((r) => [r.value, r.label]));

  return (
    <Card>
      <form className="mb-4 flex flex-wrap gap-2" role="search">
        <input name="q" defaultValue={q} placeholder="جستجو: نام، موبایل یا برند" className={`${inputCls} max-w-xs`} />
        <select name="status" defaultValue={status} className={`${inputCls} w-auto`}>
          <option value="active">فعال</option>
          <option value="inactive">غیرفعال</option>
          <option value="all">همه</option>
        </select>
        <button className={btnGhostCls}>جستجو</button>
      </form>
      <Table head={["نام", "موبایل", "برند", "فضا", "نقش", ""]} empty={members.length === 0}>
        {members.map((m) => (
          <tr key={m.id} className="border-t border-brand-50">
            <td className="py-2">
              <Link href={`/admin/members/${m.id}`} className="font-medium text-brand-700 hover:underline">
                {fullName(m)}
              </Link>
            </td>
            <td dir="ltr" className="text-right font-mono text-xs">
              {m.mobile}
            </td>
            <td>{m.company ? <Link href={`/admin/companies/${m.company.id}`} className="hover:underline">{m.company.brandName}</Link> : "—"}</td>
            <td className="text-xs" dir="ltr">
              {m.contracts.map((c) => c.space.code).join("، ") || "—"}
            </td>
            <td>{m.role === "COMPANY_ADMIN" ? <Badge tone="brand">{roleLabel[m.role]}</Badge> : roleLabel[m.role]}</td>
            <td>{!m.active && <Badge tone="gray">غیرفعال</Badge>}</td>
          </tr>
        ))}
      </Table>
      <Pager page={page} total={total} base="/admin/members" params={{ q, status }} />
    </Card>
  );
}
