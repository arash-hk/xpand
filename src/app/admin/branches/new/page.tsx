import { Suspense } from "react";
import { requireSuperAdmin } from "@/lib/auth";
import { ActionForm } from "@/components/action-form";
import { Input } from "@/components/admin-fields";
import { Card, PageHeader } from "@/components/ui";
import { FormSkeleton } from "@/components/skeleton";
import { createBranch } from "../actions";

export default function NewBranchPage() {
  return (
    <>
      <PageHeader title="شعبه‌ی جدید" crumbs={[{ href: "/admin/branches", label: "شعبه‌ها" }]} sub="تنظیمات مالی از شعبه‌ی اول کپی می‌شود و جریمه‌ی دیرکرد خاموش است؛ بعداً در تنظیمات شعبه عوضشان کنید." />
      <Card>
        <Suspense fallback={<FormSkeleton bare fields={5} />}>
          <Form />
        </Suspense>
      </Card>
    </>
  );
}

async function Form() {
  await requireSuperAdmin();
  return (
    <ActionForm action={createBranch} submitLabel="ساخت شعبه">
      <Input label="نام شعبه" name="name" placeholder="اکسپند ونک" required />
      <Input label="کد شعبه" name="code" placeholder="VNK" dir="ltr" className="text-left uppercase" maxLength={6} hint="۲ تا ۶ حرف انگلیسی؛ در شماره فاکتورها می‌آید و بعداً عوض نمی‌شود" required />
      <Input label="نام انگلیسی (روی فاکتور)" name="nameEn" placeholder="XPand Vanak" dir="ltr" className="text-left" />
      <Input label="تلفن" name="phone" dir="ltr" className="text-left" />
      <Input label="آدرس" name="address" wide />
    </ActionForm>
  );
}
