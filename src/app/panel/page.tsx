import { Suspense } from "react";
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

      <Card>
        <h2 className="mb-3 font-semibold text-brand-700">فضای من</h2>
        <Table head={["فضا", "نوع", "از", "تا", "ماهانه"]} empty={contracts.length === 0}>
          {contracts.map((c) => (
            <tr key={c.id} className="border-t border-brand-50">
              <td className="py-2" dir="ltr">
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
        <Card className="mt-6">
          <h2 className="mb-3 font-semibold text-brand-700">اعضای برند</h2>
          <Table head={["نام", "موبایل", ""]} empty={members.length === 0}>
            {members.map((m) => (
              <tr key={m.id} className="border-t border-brand-50">
                <td className="py-2">{fullName(m)}</td>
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
        <h2 className="mb-1 font-semibold text-brand-700">فاکتورها و پرداخت</h2>
        <p className="text-sm text-brand-500">به‌زودی: فاکتورها، ثبت رسید پرداخت و رزرو اتاق جلسات از همین پنل.</p>
      </Card>
    </>
  );
}
