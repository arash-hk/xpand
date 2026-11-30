import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { Card, PageHeader, buttonCls } from "@/components/ui";
import { FormSkeleton } from "@/components/skeleton";
import { AnnouncementForm } from "../announcement-form";
import { deleteAnnouncement } from "../actions";

export default function AnnouncementPage(props: PageProps<"/admin/announcements/[id]">) {
  return (
    <Suspense fallback={<FormSkeleton fields={4} />}>
      <Edit params={props.params} />
    </Suspense>
  );
}

async function Edit({ params }: { params: PageProps<"/admin/announcements/[id]">["params"] }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const a = await db.announcement.findFirst({ where: { id, ...branchScope(admin) } });
  if (!a) notFound();
  return (
    <>
      <PageHeader
        title={a.title}
        crumbs={[{ href: "/admin/announcements", label: "اطلاعیه‌ها" }]}
        action={
          <form action={deleteAnnouncement.bind(null, a.id)}>
            <button className={buttonCls("danger")}>
              <Trash2 /> حذف
            </button>
          </form>
        }
      />
      <Card>
        <AnnouncementForm a={a} />
      </Card>
    </>
  );
}
