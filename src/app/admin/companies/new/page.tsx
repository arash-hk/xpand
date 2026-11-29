import { Suspense } from "react";
import { FormSkeleton } from "@/components/skeleton";
import { requireAdmin } from "@/lib/auth";
import { Card, PageHeader } from "@/components/ui";
import { CompanyForm } from "../company-form";

export default function NewCompanyPage() {
  return (
    <>
      <PageHeader title="برند جدید" crumbs={[{ href: "/admin/companies", label: "برندها" }]} sub="بعد از ثبت، اعضا را به برند وصل کنید و مدیرش را انتخاب کنید." />
      <Card>
        <Suspense fallback={<FormSkeleton bare />}>
          <Form />
        </Suspense>
      </Card>
    </>
  );
}

async function Form() {
  return <CompanyForm admin={await requireAdmin()} />;
}
