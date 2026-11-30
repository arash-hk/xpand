import { Suspense } from "react";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { fullName } from "@/lib/format";
import { ActionForm } from "@/components/action-form";
import { Choice } from "@/components/admin-fields";
import { Card, PageHeader } from "@/components/ui";
import { FormSkeleton } from "@/components/skeleton";
import { one } from "@/components/pager";
import { recordPaymentAction } from "../actions";
import { PaymentFields } from "../payment-fields";

export default function NewPaymentPage(props: PageProps<"/admin/payments/new">) {
  return (
    <>
      <PageHeader title="ثبت پرداخت" crumbs={[{ href: "/admin/payments", label: "پرداخت‌ها" }]} sub="مبلغ به فاکتورهای باز عضو، از قدیمی‌ترین، تخصیص داده می‌شود؛ مازاد به‌عنوان اعتبار در حسابش می‌ماند." />
      <Card>
        <Suspense fallback={<FormSkeleton bare fields={7} />}>
          <Form searchParams={props.searchParams} />
        </Suspense>
      </Card>
    </>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/admin/payments/new">["searchParams"] }) {
  const admin = await requireAdmin();
  const userId = one((await searchParams).userId);
  const members = await db.user.findMany({
    where: { ...branchScope(admin), active: true, role: { in: ["MEMBER", "COMPANY_ADMIN"] } },
    select: { id: true, firstName: true, lastName: true, mobile: true, company: { select: { brandName: true } } },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });
  return (
    <ActionForm action={recordPaymentAction.bind(null, null)} submitLabel="ثبت پرداخت">
      <Choice label="پرداخت‌کننده" name="userId" defaultValue={userId} placeholder="جستجوی نام یا موبایل…" wide options={members.map((m) => ({ value: m.id, label: fullName(m), hint: `${m.mobile}${m.company ? ` · ${m.company.brandName}` : ""}` }))} />
      <PaymentFields />
    </ActionForm>
  );
}
