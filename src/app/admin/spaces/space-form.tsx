import type { Space } from "@prisma/client";
import type { CurrentUser } from "@/lib/auth";
import { ActionForm } from "@/components/action-form";
import { BranchSelect, Checkbox, Input, MoneyInput, Select } from "@/components/admin-fields";
import { Field, inputCls } from "@/components/ui";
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
      <Field label="عکس (برای اتاق جلسات)" name="photo" hint={space?.photoKey ? "عکس فعلی ثبت شده؛ برای عوض کردن فایل جدید بدهید" : "JPG یا PNG؛ در صفحه‌ی رزرو نمایش داده می‌شود"}>
        <input id="photo" name="photo" type="file" accept="image/jpeg,image/png" className={`${inputCls} py-1.5 file:ml-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1 file:text-ink`} />
      </Field>
      {space ? <Checkbox label="فعال است" name="active" defaultChecked={space.active} /> : <BranchSelect user={admin} />}
    </ActionForm>
  );
}
