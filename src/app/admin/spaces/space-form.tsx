import type { Space } from "@prisma/client";
import type { CurrentUser } from "@/lib/auth";
import { ActionForm } from "@/components/action-form";
import { BranchSelect, Checkbox, Input, MoneyInput, Select } from "@/components/admin-fields";
import { saveSpace } from "./actions";
import { spaceTypeLabel, spaceTypes } from "./labels";

export function SpaceForm({ admin, space }: { admin: CurrentUser; space?: Space }) {
  return (
    <ActionForm action={saveSpace.bind(null, space?.id ?? null)} submitLabel={space ? "ذخیره تغییرات" : "ثبت فضا"}>
      <Select label="نوع" name="type" defaultValue={space?.type ?? "DEDICATED_DESK"} options={spaceTypes.map((t) => ({ value: t, label: spaceTypeLabel[t] }))} />
      <Input label="کد" name="code" defaultValue={space?.code} dir="ltr" className="text-left" placeholder="Unit 21" hint="روی فاکتور چاپ می‌شود" required />
      <Input label="نام نمایشی" name="name" defaultValue={space?.name ?? ""} />
      <Input label="ظرفیت (نفر)" name="capacity" defaultValue={space?.capacity ?? 1} inputMode="numeric" dir="ltr" className="text-left" />
      <MoneyInput label="قیمت پایه ماهانه" name="basePrice" rial={space?.basePrice} hint="پیش‌فرض قیمت قرارداد" />
      <MoneyInput label="قیمت ساعتی" name="hourlyPrice" rial={space?.hourlyPrice} hint="فقط اتاق جلسات؛ خالی = نرخ شعبه" />
      <Input label="امکانات" name="amenities" defaultValue={space?.amenities.join("، ")} hint="با ویرگول جدا کنید" wide />
      {space ? <Checkbox label="فعال است" name="active" defaultChecked={space.active} /> : <BranchSelect user={admin} />}
    </ActionForm>
  );
}
