import { Suspense } from "react";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireMember } from "@/lib/auth";
import { formatJalali, formatMoney, fullName } from "@/lib/format";
import { Badge, Card, Loading, PageHeader, Table } from "@/components/ui";
import { spaceTypeLabel } from "@/app/admin/spaces/labels";

export default function PanelHome() {
  return (
    <Suspense fallback={<Loading />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const me = await requireMember();
  const isManager = me.role === "COMPANY_ADMIN" && me.companyId;
  const [company, contracts] = await Promise.all([
    me.companyId
      ? db.company.findUnique({
          where: { id: me.companyId },
          include: isManager ? { members: { where: { active: true }, orderBy: { lastName: "asc" } } } : undefined,
        })
      : null,
    db.contract.findMany({
      where: { status: "ACTIVE", OR: [{ userId: me.id }, ...(me.companyId ? [{ companyId: me.companyId }] : [])] },
      include: { space: true },
      orderBy: { startDate: "asc" },
    }),
  ]);
  const members = company && "members" in company ? (company.members as { id: string; firstName: string; lastName: string; mobile: string }[]) : [];

  return (
    <>
      <PageHeader title={`سلام ${me.firstName}`} sub={company ? `برند ${company.brandName}${isManager ? " · مدیر برند" : ""}` : "عضو اکسپند"} />

      <Card flush>
        <h2 className="px-5 pt-5 pb-4 text-base font-bold text-ink">فضای من</h2>
        <Table head={["فضا", "نوع", "از", "تا", "ماهانه"]} empty={contracts.length === 0}>
          {contracts.map((c) => (
            <tr key={c.id}>
              <td dir="ltr">
                {c.space.code}
              </td>
              <td>{spaceTypeLabel[c.space.type]}</td>
              <td>{formatJalali(c.startDate)}</td>
              <td>{c.endDate ? formatJalali(c.endDate) : "نامحدود"}</td>
              {/* Only the billed person or the brand manager sees the price. */}
              <td>{c.userId === me.id || isManager ? formatMoney(c.monthlyPrice) : "—"}</td>
            </tr>
          ))}
        </Table>
      </Card>

      {isManager && (
        <Card flush className="mt-6">
          <h2 className="px-5 pt-5 pb-4 text-base font-bold text-ink">اعضای برند</h2>
          <Table head={["نام", "موبایل", ""]} empty={members.length === 0}>
            {members.map((m) => (
              <tr key={m.id}>
                <td>{fullName(m)}</td>
                <td dir="ltr" className="text-right font-mono text-xs">
                  {m.mobile}
                </td>
                <td>{m.id === me.id && <Badge tone="brand">شما</Badge>}</td>
              </tr>
            ))}
          </Table>
        </Card>
      )}

      <Card className="mt-6">
        <h2 className="mb-1 text-base font-bold text-ink">فاکتورها و پرداخت</h2>
        <p className="text-sm text-ink-2">
          فاکتورها، پرداخت آنلاین و اعلام حواله در{" "}
          <Link href="/panel/invoices" className="font-semibold text-brand-600 hover:underline">
            فاکتورها و پرداخت
          </Link>
          . رزرو اتاق جلسات به‌زودی.
        </p>
      </Card>
    </>
  );
}
