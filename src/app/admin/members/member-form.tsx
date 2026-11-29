import type { User } from "@prisma/client";
import { db } from "@/lib/db";
import { branchScope, type CurrentUser } from "@/lib/auth";
import { ActionForm } from "@/components/action-form";
import { BranchSelect, Checkbox, Choice, Input, Select } from "@/components/admin-fields";
import { saveMember } from "./actions";

export const roleOptions = [
  { value: "MEMBER", label: "عضو" },
  { value: "COMPANY_ADMIN", label: "مدیر برند" },
  { value: "BRANCH_ADMIN", label: "ادمین شعبه" },
];

export async function MemberForm({ admin, member }: { admin: CurrentUser; member?: User }) {
  const companies = await db.company.findMany({
    where: member?.branchId ? { branchId: member.branchId } : branchScope(admin),
    select: { id: true, brandName: true },
    orderBy: { brandName: "asc" },
  });
  const roles = admin.role === "SUPER_ADMIN" ? roleOptions : roleOptions.slice(0, 2);

  return (
    <ActionForm action={saveMember.bind(null, member?.id ?? null)} submitLabel={member ? "ذخیره تغییرات" : "ثبت عضو"}>
      <Input label="نام" name="firstName" defaultValue={member?.firstName} required />
      <Input label="نام خانوادگی" name="lastName" defaultValue={member?.lastName} required />
      <Input label="موبایل" name="mobile" defaultValue={member?.mobile} inputMode="tel" dir="ltr" className="text-left" placeholder="09xxxxxxxxx" hint="برای ورود با کد پیامکی" required />
      <Input label="کد ملی" name="nationalId" defaultValue={member?.nationalId ?? ""} inputMode="numeric" dir="ltr" className="text-left" />
      <Input label="ایمیل" name="email" type="email" defaultValue={member?.email ?? ""} dir="ltr" className="text-left" />
      <Choice label="برند" name="companyId" defaultValue={member?.companyId} empty="بدون برند (عضو مستقل)" placeholder="بدون برند (عضو مستقل)" options={companies.map((c) => ({ value: c.id, label: c.brandName }))} />
      <Select label="نقش" name="role" defaultValue={member?.role ?? "MEMBER"} options={roles} hint="مدیر برند فاکتورهای همه‌ی اعضای برندش را می‌بیند" />
      {!member && <BranchSelect user={admin} />}
      {member && <Checkbox label="حساب فعال است" name="active" defaultChecked={member.active} />}
    </ActionForm>
  );
}
