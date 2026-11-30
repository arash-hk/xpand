import type { Announcement } from "@prisma/client";
import { toJalaliInput } from "@/lib/jalali";
import { ActionForm } from "@/components/action-form";
import { Checkbox, DateInput, Input } from "@/components/admin-fields";
import { Field, inputCls } from "@/components/ui";
import { saveAnnouncement } from "./actions";

export function AnnouncementForm({ a }: { a?: Announcement }) {
  return (
    <ActionForm action={saveAnnouncement.bind(null, a?.id ?? null)} submitLabel={a ? "ذخیره تغییرات" : "انتشار اطلاعیه"}>
      <Input label="عنوان" name="title" defaultValue={a?.title} wide />
      <Field label="متن" name="body" wide>
        <textarea id="body" name="body" rows={4} defaultValue={a?.body} className={`${inputCls} h-auto py-2`} />
      </Field>
      <DateInput label="تاریخ انتشار" name="publishAt" defaultValue={a ? toJalaliInput(a.publishAt) : undefined} hint="خالی = همین حالا" />
      <DateInput label="تاریخ انقضا" name="expiresAt" defaultValue={a?.expiresAt ? toJalaliInput(a.expiresAt) : undefined} hint="خالی = بدون انقضا" />
      <Checkbox label="سنجاق شود (بالای پنل اعضا)" name="pinned" defaultChecked={a?.pinned} />
      <Checkbox label="برای همه‌ی اعضای شعبه پیامک شود (یک بار)" name="sendSms" defaultChecked={a?.sendSms} />
    </ActionForm>
  );
}
