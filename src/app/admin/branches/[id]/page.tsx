import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Armchair, Settings, Users, Wallet } from "lucide-react";
import { db } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/auth";
import { formatJalali, formatMobile, formatTomanShort, fullName } from "@/lib/format";
import { ActionForm } from "@/components/action-form";
import { Input } from "@/components/admin-fields";
import { Avatar, Badge, Card, Code, LinkButton, PageHeader, StatCard, Table, fa } from "@/components/ui";
import { StatsSkeleton } from "@/components/skeleton";
import { addBranchAdmin } from "../actions";
import { branchStats } from "../stats";
import { AdminToggle, OpenBranchButton } from "./branch-ui";

export default function BranchPage(props: PageProps<"/admin/branches/[id]">) {
  return (
    <Suspense fallback={<StatsSkeleton />}>
      <Branch params={props.params} />
    </Suspense>
  );
}

async function Branch({ params }: { params: PageProps<"/admin/branches/[id]">["params"] }) {
  await requireSuperAdmin();
  const { id } = await params;
  const branch = await db.branch.findUnique({ where: { id } });
  if (!branch) notFound();
  const [stats, admins, spaceCount] = await Promise.all([
    branchStats([id]).then((s) => s[id]),
    db.user.findMany({ where: { branchId: id, role: "BRANCH_ADMIN" }, orderBy: [{ active: "desc" }, { createdAt: "asc" }] }),
    db.space.count({ where: { branchId: id, active: true } }),
  ]);

  return (
    <>
      <PageHeader
        title={branch.name}
        crumbs={[{ href: "/admin/branches", label: "شعبه‌ها" }]}
        sub={
          <span className="flex flex-wrap items-center gap-2">
            <Code>{branch.code}</Code>
            {branch.address}
          </span>
        }
        action={
          <>
            <LinkButton href={`/admin/settings?branch=${branch.id}`} variant="secondary" icon={<Settings />}>
              تنظیمات مالی
            </LinkButton>
            <OpenBranchButton id={branch.id} />
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="اشغال صندلی‌ها" value={`${fa(stats.occupancy)}٪`} note={`${fa(stats.used)} از ${fa(stats.capacity)}`} icon={<Armchair />} />
        <StatCard label="فضاها" value={fa(spaceCount)} unit="فضا" icon={<Armchair />} iconTone="copper" />
        <StatCard label="اعضای فعال" value={fa(stats.members)} unit="نفر" icon={<Users />} />
        <StatCard label="مطالبات معوق" value={stats.debt > 0n ? formatTomanShort(stats.debt) : "۰"} unit="تومان" icon={<Wallet />} iconTone="red" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_380px]">
        <Card flush>
          <h2 className="px-5 pt-5 pb-4 text-base font-bold text-ink">ادمین‌های شعبه</h2>
          <Table head={["ادمین", "از تاریخ", "وضعیت", ""]} empty={admins.length === 0} emptyText="این شعبه هنوز ادمین ندارد." minWidth={520}>
            {admins.map((a) => (
              <tr key={a.id} className={a.active ? "" : "opacity-60"}>
                <td>
                  <span className="flex items-center gap-3">
                    <Avatar name={fullName(a)} />
                    <span>
                      <span className="block font-semibold text-ink">{fullName(a)}</span>
                      <span dir="ltr" className="block text-right font-mono text-xs text-ink-3">
                        {formatMobile(a.mobile)}
                      </span>
                    </span>
                  </span>
                </td>
                <td className="tabular text-ink-2">{formatJalali(a.createdAt)}</td>
                <td>{a.active ? <Badge tone="green">فعال</Badge> : <Badge>دسترسی قطع</Badge>}</td>
                <td className="text-left">
                  <AdminToggle id={a.id} active={a.active} name={fullName(a)} />
                </td>
              </tr>
            ))}
          </Table>
        </Card>

        <Card>
          <h2 className="mb-1 text-base font-bold text-ink">افزودن ادمین</h2>
          <p className="mb-4 text-xs text-ink-3">ادمین با همین شماره و کد پیامکی وارد می‌شود و فقط داده‌ی این شعبه را می‌بیند. اگر شماره قبلاً عضو همین شعبه باشد، ادمین می‌شود.</p>
          <ActionForm action={addBranchAdmin.bind(null, branch.id)} submitLabel="افزودن ادمین" className="grid gap-4">
            <Input label="نام" name="firstName" />
            <Input label="نام خانوادگی" name="lastName" />
            <Input label="موبایل" name="mobile" inputMode="tel" dir="ltr" className="text-left" placeholder="09xxxxxxxxx" />
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
