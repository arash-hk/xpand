import { Suspense } from "react";
import { FormSkeleton } from "@/components/skeleton";
import { requireAdmin } from "@/lib/auth";
import { Card, PageHeader } from "@/components/ui";
import { one } from "@/components/pager";
import { ContractForm } from "../contract-form";

export default function NewContractPage(props: PageProps<"/admin/contracts/new">) {
  return (
    <>
      <PageHeader title="قرارداد جدید" crumbs={[{ href: "/admin/contracts", label: "قراردادها" }]} sub="ظرفیت فضا در بازه‌ی قرارداد بررسی می‌شود." />
      <Card>
        <Suspense fallback={<FormSkeleton bare />}>
          <Form searchParams={props.searchParams} />
        </Suspense>
      </Card>
    </>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/admin/contracts/new">["searchParams"] }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  return <ContractForm admin={admin} prefill={{ userId: one(sp.userId), companyId: one(sp.companyId), spaceId: one(sp.spaceId) }} />;
}
