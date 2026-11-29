import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { formatJalali, formatMoney, fullName } from "@/lib/format";
import { Card, LinkButton, Loading, PageHeader, Table } from "@/components/ui";
import { ContractStatusBadge } from "@/app/admin/contracts/status";
import { SpaceForm } from "../space-form";

export default function SpacePage(props: PageProps<"/admin/spaces/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Space params={props.params} />
    </Suspense>
  );
}

async function Space({ params }: { params: PageProps<"/admin/spaces/[id]">["params"] }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const space = await db.space.findFirst({
    where: { id, ...branchScope(admin) },
    include: { contracts: { include: { user: true, company: true }, orderBy: [{ status: "asc" }, { startDate: "desc" }] } },
  });
  if (!space) notFound();

  return (
    <>
      <PageHeader
        title={space.code}
        sub={<Link href="/admin/spaces" className="hover:underline">← فضاها</Link>}
        action={space.type !== "MEETING_ROOM" && space.active ? <LinkButton href={`/admin/contracts/new?spaceId=${space.id}`}>قرارداد جدید</LinkButton> : undefined}
      />
      <Card>
        <SpaceForm admin={admin} space={space} />
      </Card>
      {space.type !== "MEETING_ROOM" && (
        <Card className="mt-6">
          <h2 className="mb-3 font-semibold text-brand-700">سابقه‌ی قراردادها</h2>
          <Table head={["عضو / برند", "صندلی", "شروع", "پایان", "ماهانه", "وضعیت"]} empty={space.contracts.length === 0}>
            {space.contracts.map((c) => (
              <tr key={c.id} className="border-t border-brand-50">
                <td className="py-2">
                  <Link href={`/admin/contracts/${c.id}`} className="hover:underline">
                    {c.company?.brandName ?? fullName(c.user)}
                  </Link>
                </td>
                <td>{c.seats.toLocaleString("fa-IR")}</td>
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
      )}
    </>
  );
}
