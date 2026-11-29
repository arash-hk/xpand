import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { formatJalali, formatMoney, fullName } from "@/lib/format";
import { Badge, Card, LinkButton, Loading, PageHeader, Table } from "@/components/ui";
import { ContractStatusBadge } from "@/app/admin/contracts/status";
import { CompanyForm } from "../company-form";

export default function CompanyPage(props: PageProps<"/admin/companies/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Company params={props.params} />
    </Suspense>
  );
}

async function Company({ params }: { params: PageProps<"/admin/companies/[id]">["params"] }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const company = await db.company.findFirst({
    where: { id, ...branchScope(admin) },
    include: {
      members: { orderBy: { lastName: "asc" } },
      contracts: { include: { space: true, user: true }, orderBy: [{ status: "asc" }, { startDate: "desc" }] },
    },
  });
  if (!company) notFound();

  return (
    <>
      <PageHeader
        title={company.brandName}
        sub={<Link href="/admin/companies" className="hover:underline">← برندها</Link>}
        action={<LinkButton href={`/admin/contracts/new?companyId=${company.id}`}>قرارداد جدید</LinkButton>}
      />
      <Card>
        <CompanyForm admin={admin} company={company} members={company.members.filter((m) => m.active)} />
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold text-brand-700">اعضای برند</h2>
          <Table head={["نام", "موبایل", ""]} empty={company.members.length === 0}>
            {company.members.map((m) => (
              <tr key={m.id} className="border-t border-brand-50">
                <td className="py-2">
                  <Link href={`/admin/members/${m.id}`} className="hover:underline">
                    {fullName(m)}
                  </Link>
                </td>
                <td dir="ltr" className="text-right font-mono text-xs">
                  {m.mobile}
                </td>
                <td>
                  {m.id === company.managerId && <Badge tone="brand">مدیر</Badge>} {!m.active && <Badge>غیرفعال</Badge>}
                </td>
              </tr>
            ))}
          </Table>
          <p className="mt-3 text-xs text-brand-400">برای اضافه کردن عضو، در فرم عضو این برند را انتخاب کنید.</p>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold text-brand-700">قراردادها</h2>
          <Table head={["فضا", "شروع", "ماهانه", "وضعیت"]} empty={company.contracts.length === 0}>
            {company.contracts.map((c) => (
              <tr key={c.id} className="border-t border-brand-50">
                <td className="py-2" dir="ltr">
                  <Link href={`/admin/contracts/${c.id}`} className="hover:underline">
                    {c.space.code}
                  </Link>
                </td>
                <td>{formatJalali(c.startDate)}</td>
                <td>{formatMoney(c.monthlyPrice)}</td>
                <td>
                  <ContractStatusBadge status={c.status} endDate={c.endDate} />
                </td>
              </tr>
            ))}
          </Table>
        </Card>
      </div>
    </>
  );
}
