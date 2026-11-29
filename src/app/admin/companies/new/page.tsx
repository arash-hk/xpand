import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { Card, Loading, PageHeader } from "@/components/ui";
import { CompanyForm } from "../company-form";

export default function NewCompanyPage() {
  return (
    <>
      <PageHeader title="برند جدید" sub="بعد از ثبت، اعضا را به برند وصل کنید و مدیرش را انتخاب کنید." />
      <Card>
        <Suspense fallback={<Loading />}>
          <Form />
        </Suspense>
      </Card>
    </>
  );
}

async function Form() {
  return <CompanyForm admin={await requireAdmin()} />;
}
