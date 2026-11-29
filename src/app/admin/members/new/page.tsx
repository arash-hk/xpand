import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { Card, Loading, PageHeader } from "@/components/ui";
import { MemberForm } from "../member-form";

export default function NewMemberPage() {
  return (
    <>
      <PageHeader title="عضو جدید" sub="بعد از ثبت، می‌توانید برایش قرارداد فضا بسازید." />
      <Card>
        <Suspense fallback={<Loading />}>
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
