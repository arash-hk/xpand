import { Suspense } from "react";
import { FormSkeleton } from "@/components/skeleton";
import { requireAdmin } from "@/lib/auth";
import { Card, PageHeader } from "@/components/ui";
import { MemberForm } from "../member-form";

export default function NewMemberPage() {
  return (
    <>
      <PageHeader title="عضو جدید" crumbs={[{ href: "/admin/members", label: "اعضا" }]} sub="بعد از ثبت، می‌توانید برایش قرارداد فضا بسازید." />
      <Card>
        <Suspense fallback={<FormSkeleton bare />}>
          <Form />
        </Suspense>
      </Card>
    </>
  );
}

async function Form() {
  const admin = await requireAdmin();
  return <MemberForm admin={admin} />;
}
