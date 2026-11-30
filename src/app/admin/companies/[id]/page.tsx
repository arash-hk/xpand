import { Suspense } from "react";
import { FormSkeleton } from "@/components/skeleton";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { formatJalali, formatMoney, fullName } from "@/lib/format";
import { Badge, Card, LinkButton, PageHeader, Table } from "@/components/ui";
import { ContractStatusBadge } from "@/app/admin/contracts/status";
import { CompanyForm } from "../company-form";
import { Ledger } from "@/app/admin/members/ledger";

export default function CompanyPage(props: PageProps<"/admin/companies/[id]">) {
  return (
    <Suspense fallback={<FormSkeleton />}>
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
        crumbs={[{ href: "/admin/companies", label: "برندها" }]}
        action={<LinkButton href={`/admin/contracts/new?companyId=${company.id}`}>قرارداد جدید</LinkButton>}
      />
      <Card>
        <CompanyForm admin={admin} company={company} members={company.members.filter((m) => m.active)} />
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card flush>
          <h2 className="px-5 pt-5 pb-4 text-base font-bold text-ink">اعضای برند</h2>
          <Table head={["نام", "موبایل", ""]} empty={company.members.length === 0}>
            {company.members.map((m) => (
              <tr key={m.id}>
                <td>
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
          <p className="border-t border-line px-5 py-3 text-xs text-ink-3">برای اضافه کردن عضو، در فرم عضو این برند را انتخاب کنید.</p>
        </Card>
        <Card flush>
          <h2 className="px-5 pt-5 pb-4 text-base font-bold text-ink">قراردادها</h2>
          <Table head={["فضا", "شروع", "ماهانه", "وضعیت"]} empty={company.contracts.length === 0}>
            {company.contracts.map((c) => (
              <tr key={c.id}>
                <td dir="ltr">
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
      <div className="mt-6">
        <Ledger userIds={company.members.map((m) => m.id)} title="حساب برند (همه‌ی اعضا)" showWho />
      </div>
    </>
  );
}
