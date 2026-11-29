import type { Company, User } from "@prisma/client";
import type { CurrentUser } from "@/lib/auth";
import { fullName } from "@/lib/format";
import { ActionForm } from "@/components/action-form";
import { BranchSelect, Choice, Input } from "@/components/admin-fields";
import { saveCompany } from "./actions";

export function CompanyForm({ admin, company, members = [] }: { admin: CurrentUser; company?: Company; members?: User[] }) {
  return (
    <ActionForm action={saveCompany.bind(null, company?.id ?? null)} submitLabel={company ? "ذخیره تغییرات" : "ثبت برند"}>
      <Input label="نام برند" name="brandName" defaultValue={company?.brandName} required />
      <Input label="نام حقوقی" name="legalName" defaultValue={company?.legalName ?? ""} />
      <Input label="شناسه ملی" name="nationalId" defaultValue={company?.nationalId ?? ""} inputMode="numeric" dir="ltr" className="text-left" />
      {company ? (
        <Choice
          label="مدیر برند"
          name="managerId"
          defaultValue={company.managerId}
          empty={members.length ? "بدون مدیر" : "اول عضوی به این برند اضافه کنید"}
          placeholder="بدون مدیر"
          options={members.map((m) => ({ value: m.id, label: fullName(m) }))}
          hint="فاکتورهای همه‌ی اعضای برند را در پنلش می‌بیند"
        />
      ) : (
        <BranchSelect user={admin} />
      )}
    </ActionForm>
  );
}
