import { Suspense } from "react";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { ActionForm } from "@/components/action-form";
import { Checkbox, Input, MoneyInput } from "@/components/admin-fields";
import { Card, Field, Loading, PageHeader, inputCls } from "@/components/ui";
import { one } from "@/components/pager";
import { saveBranch } from "./actions";

export default function SettingsPage(props: PageProps<"/admin/settings">) {
  return (
    <>
      <PageHeader title="تنظیمات شعبه" sub="روی فاکتورها، مالیات، جریمه و رزرو اتاق جلسات اثر دارد." />
      <Suspense fallback={<Loading />}>
        <Settings searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

const ltr = { dir: "ltr" as const, className: "text-left" };

async function Settings({ searchParams }: { searchParams: PageProps<"/admin/settings">["searchParams"] }) {
  const admin = await requireAdmin();
  const branches =
    admin.role === "SUPER_ADMIN"
      ? await db.branch.findMany({ orderBy: { name: "asc" } })
      : await db.branch.findMany({ where: { id: admin.branchId ?? "__none__" } });
  const picked = one((await searchParams).branch);
  const b = branches.find((x) => x.id === picked) ?? branches.find((x) => x.id === admin.viewBranchId) ?? branches[0];
  if (!b) return <Card>شعبه‌ای تعریف نشده است.</Card>;

  return (
    <>
      {branches.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2 text-sm">
          {branches.map((x) => (
            <Link key={x.id} href={`/admin/settings?branch=${x.id}`} className={`rounded-xl px-3 py-1 ${x.id === b.id ? "bg-brand-600 text-white" : "bg-surface text-brand-600"}`}>
              {x.name}
            </Link>
          ))}
        </div>
      )}
      {/* key: switching branch remounts the form with that branch's values */}
      <ActionForm key={b.id} action={saveBranch.bind(null, b.id)} submitLabel="ذخیره تنظیمات" className="grid gap-6">
        <Card>
          <h2 className="mb-4 text-base font-bold text-ink">مشخصات</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="نام شعبه" name="name" defaultValue={b.name} />
            <Input label="نام انگلیسی (روی فاکتور)" name="nameEn" defaultValue={b.nameEn ?? ""} {...ltr} />
            <Input label="کد شعبه" name="code" defaultValue={b.code} disabled {...ltr} hint="در شماره فاکتورها استفاده شده و قابل تغییر نیست" />
            <Input label="تلفن" name="phone" defaultValue={b.phone ?? ""} {...ltr} />
            <Input label="آدرس" name="address" defaultValue={b.address ?? ""} wide />
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 text-base font-bold text-ink">فاکتور و حساب بانکی</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="صادرکننده‌ی فاکتور" name="issuerName" defaultValue={b.issuerName ?? ""} hint="نام شخص حقوقی روی فاکتور" />
            <Input label="بانک" name="bankName" defaultValue={b.bankName ?? ""} />
            <Input label="شماره حساب" name="bankAccountNo" defaultValue={b.bankAccountNo ?? ""} {...ltr} />
            <Input label="شبا" name="iban" defaultValue={b.iban ?? ""} placeholder="IR000000000000000000000000" {...ltr} />
            <Input label="مالیات (درصد)" name="taxPercent" defaultValue={b.taxPercent} inputMode="numeric" {...ltr} />
            <Input label="مهلت پرداخت (روز بعد از صدور)" name="paymentTermDays" defaultValue={b.paymentTermDays} inputMode="numeric" {...ltr} />
            <Field label="اطلاعیه (فارسی، در پنل اعضا)" name="invoiceNotice" wide>
              <textarea id="invoiceNotice" name="invoiceNotice" rows={2} defaultValue={b.invoiceNotice ?? ""} className={`${inputCls} h-auto py-2`} />
            </Field>
            <Field label="اطلاعیه‌ی پایین فاکتور (انگلیسی، روی PDF)" name="invoiceNoticeEn" wide hint="فاکتور PDF فقط انگلیسی است">
              <textarea id="invoiceNoticeEn" name="invoiceNoticeEn" dir="ltr" rows={2} defaultValue={b.invoiceNoticeEn ?? ""} className={`${inputCls} h-auto py-2 text-left`} placeholder="Refer a new member and get one month free." />
            </Field>
          </div>
        </Card>

        <Card>
          <h2 className="mb-1 text-base font-bold text-ink">جریمه‌ی دیرکرد</h2>
          <p className="mb-4 text-xs text-warning">تا وقتی بند جریمه در قرارداد اعضا نیامده، خاموش بماند.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Checkbox label="جریمه فعال است" name="lateFeeEnabled" defaultChecked={b.lateFeeEnabled} />
            <Input label="جریمه‌ی روزانه (درصد)" name="lateFeeDailyPercent" defaultValue={String(b.lateFeeDailyBp / 100)} inputMode="decimal" {...ltr} hint="۱ یعنی روزی ۱٪ مانده‌ی فاکتور" />
            <Input label="مهلت ارفاق (روز)" name="lateFeeGraceDays" defaultValue={b.lateFeeGraceDays} inputMode="numeric" {...ltr} hint="جریمه از چند روز بعد از سررسید شروع شود" />
            <Input label="سقف جریمه (درصد مبلغ فاکتور)" name="lateFeeCapPercent" defaultValue={b.lateFeeCapPercent ?? ""} inputMode="numeric" {...ltr} hint="خالی = بدون سقف" />
          </div>
        </Card>

        <Card>
          <h2 className="mb-1 text-base font-bold text-ink">یادآوری پیامکی</h2>
          <p className="mb-4 text-xs text-ink-3">هر شب برای فاکتورهای پرداخت‌نشده، در این روزها نسبت به سررسید پیامک می‌رود. بعد از پرداخت، یادآوری‌ها خودکار متوقف می‌شوند.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="روزهای یادآوری" name="reminderDays" defaultValue={b.reminderDays.join(", ")} {...ltr} hint="منفی = قبل از سررسید، ۰ = روز سررسید، مثبت = بعد از آن؛ مثل -2, 0, 3, 7. خالی = بدون یادآوری" />
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 text-base font-bold text-ink">اتاق جلسات</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <MoneyInput label="نرخ ساعتی پیش‌فرض" name="meetingRoomHourly" rial={b.meetingRoomHourly} hint="برای عضو و مهمان؛ هر اتاق می‌تواند نرخ خودش را داشته باشد" />
            <Input label="مهلت لغو توسط عضو (ساعت قبل از شروع)" name="cancelHours" defaultValue={b.cancelHours} inputMode="numeric" {...ltr} />
            <Input label="شروع ساعت کاری" name="openHour" defaultValue={b.openHour} inputMode="numeric" {...ltr} hint="مثلاً ۸" />
            <Input label="پایان ساعت کاری" name="closeHour" defaultValue={b.closeHour} inputMode="numeric" {...ltr} hint="رزرو باید تا این ساعت تمام شود، مثلاً ۲۰" />
          </div>
        </Card>
      </ActionForm>
    </>
  );
}
