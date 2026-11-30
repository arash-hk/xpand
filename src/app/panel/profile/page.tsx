import { Suspense } from "react";
import { db } from "@/lib/db";
import { requireMember } from "@/lib/auth";
import { ActionForm } from "@/components/action-form";
import { Input } from "@/components/admin-fields";
import { Card, PageHeader } from "@/components/ui";
import { FormSkeleton } from "@/components/skeleton";
import { saveProfileAction } from "../team-actions";

export default function ProfilePage() {
  return (
    <>
      <PageHeader title="پروفایل" sub="برای تغییر نام یا شماره موبایل با پذیرش هماهنگ کنید؛ شماره موبایل راه ورود شماست." />
      <Card>
        <Suspense fallback={<FormSkeleton bare fields={4} />}>
          <Form />
        </Suspense>
      </Card>
    </>
  );
}

async function Form() {
  const me = await requireMember();
  const u = await db.user.findUniqueOrThrow({ where: { id: me.id }, include: { company: true } });
  return (
    <ActionForm action={saveProfileAction} submitLabel="ذخیره">
      <Input label="نام" name="firstNameView" defaultValue={`${u.firstName} ${u.lastName}`} disabled />
      <Input label="موبایل" name="mobileView" defaultValue={u.mobile} dir="ltr" className="text-left" disabled />
      <Input label="برند" name="companyView" defaultValue={u.company?.brandName ?? "عضو مستقل"} disabled />
      <Input label="ایمیل" name="email" type="email" defaultValue={u.email ?? ""} dir="ltr" className="text-left" hint="برای دریافت فاکتورها در آینده" />
    </ActionForm>
  );
}
