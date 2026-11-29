import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/auth";
import { formatTomanShort } from "@/lib/format";
import { Badge, Code, LinkButton, PageHeader, fa } from "@/components/ui";
import { StatsSkeleton } from "@/components/skeleton";
import { branchStats } from "./stats";

export default function BranchesPage() {
  return (
    <>
      <PageHeader
        title="شعبه‌ها"
        sub="همه‌ی شعبه‌های اکسپند. برای کار روی یک شعبه، آن را از بالای منو انتخاب کنید."
        action={
          <LinkButton href="/admin/branches/new" icon={<Plus />}>
            شعبه‌ی جدید
          </LinkButton>
        }
      />
      <Suspense fallback={<StatsSkeleton count={2} />}>
        <Branches />
      </Suspense>
    </>
  );
}

async function Branches() {
  await requireSuperAdmin();
  const branches = await db.branch.findMany({ orderBy: { createdAt: "asc" } });
  const stats = await branchStats(branches.map((b) => b.id));

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {branches.map((b) => {
        const s = stats[b.id];
        return (
          <Link key={b.id} href={`/admin/branches/${b.id}`} className="group rounded-card border border-line bg-surface p-5 shadow-card transition hover:-translate-y-0.5 hover:border-line-strong">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-ink">{b.name}</h2>
                  <Code>{b.code}</Code>
                </div>
                <p className="mt-1 text-xs text-ink-3">{b.address ?? "آدرس ثبت نشده"}</p>
              </div>
              <ArrowLeft className="size-5 text-ink-3 transition group-hover:-translate-x-1 group-hover:text-brand-600" />
            </div>

            <div className="mt-5">
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-ink-2">اشغال صندلی‌ها</span>
                <span className="tabular font-bold text-ink">
                  {fa(s.occupancy)}٪ <span className="text-xs font-normal text-ink-3">({fa(s.used)} از {fa(s.capacity)})</span>
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full bg-brand-600" style={{ width: `${s.occupancy}%` }} />
              </div>
            </div>

            <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4 text-center">
              <div>
                <dt className="text-xs text-ink-3">اعضای فعال</dt>
                <dd className="mt-1 tabular text-lg font-bold text-ink">{fa(s.members)}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-3">معوقات</dt>
                <dd className="mt-1 tabular text-lg font-bold whitespace-nowrap text-danger">{s.debt > 0n ? formatTomanShort(s.debt) : "۰"}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-3">ادمین</dt>
                <dd className="mt-1 text-lg font-bold text-ink">{s.admins ? fa(s.admins) : <Badge tone="amber">ندارد</Badge>}</dd>
              </div>
            </dl>
          </Link>
        );
      })}
    </div>
  );
}
