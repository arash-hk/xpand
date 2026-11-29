import type { Contract } from "@prisma/client";
import { db } from "@/lib/db";
import { branchScope, type CurrentUser } from "@/lib/auth";
import { fullName } from "@/lib/format";
import { toJalaliInput } from "@/lib/jalali";
import { ActionForm } from "@/components/action-form";
import { DateInput, Input, MoneyInput, Select } from "@/components/admin-fields";
import { Field, inputCls } from "@/components/ui";
import { contractableTypes, spaceTypeLabel } from "@/app/admin/spaces/labels";
import { saveContract } from "./actions";
import { contractStatusLabel } from "./status";

type Prefill = { userId?: string; companyId?: string; spaceId?: string };

export async function ContractForm({ admin, contract, prefill = {} }: { admin: CurrentUser; contract?: Contract; prefill?: Prefill }) {
  const scope = contract ? { branchId: contract.branchId } : branchScope(admin);
  const [spaces, members, companies] = await Promise.all([
    db.space.findMany({
      where: { ...scope, type: { in: contractableTypes }, ...(contract ? { id: contract.spaceId } : { active: true }) },
      include: { contracts: { where: { status: "ACTIVE" }, select: { seats: true } } },
      orderBy: [{ type: "asc" }, { code: "asc" }],
    }),
    db.user.findMany({
      where: { ...scope, active: true, role: { in: ["MEMBER", "COMPANY_ADMIN"] } },
      select: { id: true, firstName: true, lastName: true, mobile: true, company: { select: { brandName: true } } },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    }),
    db.company.findMany({ where: scope, select: { id: true, brandName: true, managerId: true }, orderBy: { brandName: "asc" } }),
  ]);

  const prefCompany = companies.find((c) => c.id === prefill.companyId);
  const v = {
    spaceId: contract?.spaceId ?? prefill.spaceId,
    userId: contract?.userId ?? prefill.userId ?? prefCompany?.managerId ?? undefined,
    companyId: contract?.companyId ?? prefill.companyId,
  };

  return (
    <ActionForm action={saveContract.bind(null, contract?.id ?? null)} submitLabel={contract ? "ذخیره تغییرات" : "ثبت قرارداد"}>
      <Field label="فضا" name="spaceId" hint={contract ? "برای جابه‌جایی، این قرارداد را ببندید و قرارداد تازه بسازید" : "عدد داخل پرانتز: صندلی پر / ظرفیت"}>
        <select id="spaceId" name="spaceId" defaultValue={v.spaceId ?? ""} className={inputCls} disabled={!!contract}>
          <option value="">انتخاب فضا</option>
          {spaces.map((s) => {
            const used = s.contracts.reduce((n, c) => n + c.seats, 0);
            return (
              <option key={s.id} value={s.id}>
                {s.code} · {spaceTypeLabel[s.type]}
                {s.type !== "VIRTUAL_OFFICE" ? ` (${used.toLocaleString("fa-IR")}/${s.capacity.toLocaleString("fa-IR")})` : ""}
              </option>
            );
          })}
        </select>
      </Field>
      <Select
        label="صورتحساب به نام"
        name="userId"
        defaultValue={v.userId}
        empty="انتخاب عضو"
        options={members.map((m) => ({ value: m.id, label: `${fullName(m)} · ${m.mobile}${m.company ? ` · ${m.company.brandName}` : ""}` }))}
      />
      <Select label="برند" name="companyId" defaultValue={v.companyId} empty="بدون برند" options={companies.map((c) => ({ value: c.id, label: c.brandName }))} hint="برای اتاق‌های خصوصی برندها" />
      <Input label="تعداد صندلی" name="seats" defaultValue={contract?.seats ?? 1} inputMode="numeric" dir="ltr" className="text-left" />
      <DateInput label="شروع" name="startDate" defaultValue={contract ? toJalaliInput(contract.startDate) : toJalaliInput(new Date())} />
      <DateInput label="پایان" name="endDate" defaultValue={contract?.endDate ? toJalaliInput(contract.endDate) : undefined} hint="خالی = نامحدود" />
      <MoneyInput label="مبلغ ماهانه" name="monthlyPrice" rial={contract?.monthlyPrice} hint={contract ? undefined : "خالی = قیمت پایه‌ی فضا"} />
      <MoneyInput label="ودیعه" name="deposit" rial={contract?.deposit} />
      {contract && (
        <Select
          label="وضعیت"
          name="status"
          defaultValue={contract.status}
          options={(["ACTIVE", "ENDED", "CANCELLED"] as const).map((s) => ({ value: s, label: contractStatusLabel[s] }))}
          hint="با «پایان‌یافته»، اگر تاریخ پایان خالی باشد امروز ثبت می‌شود"
        />
      )}
      {/* A disabled select is not submitted, so send the fixed space id separately. */}
      {contract && <input type="hidden" name="spaceId" value={contract.spaceId} />}
      <Field label="یادداشت" name="notes" wide>
        <textarea id="notes" name="notes" rows={3} defaultValue={contract?.notes ?? ""} className={inputCls} />
      </Field>
    </ActionForm>
  );
}
