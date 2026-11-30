import { Suspense } from "react";
import Link from "next/link";
import { Pin } from "lucide-react";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { formatJalali } from "@/lib/format";
import { nowMs } from "@/lib/week";
import { Badge, Card, EmptyState, PageHeader, Table } from "@/components/ui";
import { FormSkeleton, TableSkeleton } from "@/components/skeleton";
import { AnnouncementForm } from "./announcement-form";

export default function AnnouncementsPage() {
  return (
    <>
      <PageHeader title="اطلاعیه‌ها" sub="در پنل اعضا نمایش داده می‌شوند؛ موارد مهم را می‌شود پیامک هم کرد." />
      <Card>
        <h2 className="mb-4 text-base font-bold text-ink">اطلاعیه‌ی جدید</h2>
        <Suspense fallback={<FormSkeleton bare fields={4} />}>
          <NewForm />
        </Suspense>
      </Card>
      <div className="mt-6">
        <Suspense fallback={<TableSkeleton rows={4} />}>
          <List />
        </Suspense>
      </div>
    </>
  );
}

async function NewForm() {
  await requireAdmin();
  return <AnnouncementForm />;
}

async function List() {
  const admin = await requireAdmin();
  const list = await db.announcement.findMany({ where: branchScope(admin), orderBy: [{ pinned: "desc" }, { publishAt: "desc" }], take: 50 });
  const now = nowMs();
  return (
    <Card flush>
      <h2 className="px-5 pt-5 pb-4 text-base font-bold text-ink">همه‌ی اطلاعیه‌ها</h2>
      {list.length ? (
        <Table head={["عنوان", "انتشار", "انقضا", "وضعیت", ""]} minWidth={640}>
          {list.map((a) => {
            const live = a.publishAt.getTime() <= now && (!a.expiresAt || a.expiresAt.getTime() > now);
            return (
              <tr key={a.id}>
                <td>
                  <Link href={`/admin/announcements/${a.id}`} className="flex items-center gap-1.5 font-semibold text-ink hover:text-brand-600">
                    {a.pinned && <Pin className="size-3.5 text-copper" />}
                    {a.title}
                  </Link>
                  <span className="block max-w-md truncate text-xs text-ink-3">{a.body}</span>
                </td>
                <td className="tabular text-ink-2">{formatJalali(a.publishAt)}</td>
                <td className="tabular text-ink-2">{a.expiresAt ? formatJalali(a.expiresAt) : "—"}</td>
                <td>{live ? <Badge tone="green">در حال نمایش</Badge> : a.publishAt.getTime() > now ? <Badge tone="amber">زمان‌بندی‌شده</Badge> : <Badge>منقضی</Badge>}</td>
                <td>{a.sendSms && <Badge tone="brand" dot={false}>پیامک</Badge>}</td>
              </tr>
            );
          })}
        </Table>
      ) : (
        <EmptyState text="هنوز اطلاعیه‌ای نیست." />
      )}
    </Card>
  );
}
