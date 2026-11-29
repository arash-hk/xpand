import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { branchScope, editableRoles, requireAdmin } from "@/lib/auth";
import { formatJalali, formatMoney, fullName } from "@/lib/format";
import { Card, LinkButton, Loading, PageHeader, Table } from "@/components/ui";
import { ContractStatusBadge } from "@/app/admin/contracts/status";
import { MemberForm } from "../member-form";

export default function MemberPage(props: PageProps<"/admin/members/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Member params={props.params} />
    </Suspense>
  );
}

async function Member({ params }: { params: PageProps<"/admin/members/[id]">["params"] }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const member = await db.user.findFirst({ where: { id, ...branchScope(admin), role: { in: editableRoles(admin.role) } } });
  if (!member) notFound();
  const contracts = await db.contract.findMany({
    where: { OR: [{ userId: id }, ...(member.companyId ? [{ companyId: member.companyId }] : [])] },
    include: { space: true, user: true },
    orderBy: [{ status: "asc" }, { startDate: "desc" }],
  });

  return (
    <>
      <PageHeader
        title={fullName(member)}
        sub={<Link href="/admin/members" className="hover:underline">← اعضا</Link>}
        action={<LinkButton href={`/admin/contracts/new?userId=${member.id}`}>قرارداد جدید</LinkButton>}
      />
      <Card>
        <MemberForm admin={admin} member={member} />
      </Card>
      <Card className="mt-6">
        <h2 className="mb-3 font-semibold text-brand-700">قراردادها</h2>
        <Table head={["فضا", "صورتحساب به نام", "شروع", "پایان", "ماهانه", "وضعیت"]} empty={contracts.length === 0}>
          {contracts.map((c) => (
            <tr key={c.id} className="border-t border-brand-50">
              <td className="py-2" dir="ltr">
                <Link href={`/admin/contracts/${c.id}`} className="hover:underline">
                  {c.space.code}
                </Link>
              </td>
              <td>{fullName(c.user)}</td>
              <td>{formatJalali(c.startDate)}</td>
              <td>{c.endDate ? formatJalali(c.endDate) : "نامحدود"}</td>
              <td>{formatMoney(c.monthlyPrice)}</td>
              <td>
                <ContractStatusBadge status={c.status} endDate={c.endDate} />
              </td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
