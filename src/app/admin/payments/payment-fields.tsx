// Fields shared by "record payment" (admin) and "report payment" (member). Server component.
import { toJalaliInput } from "@/lib/jalali";
import { DateInput, Input, MoneyInput, Select } from "@/components/admin-fields";
import { Field, inputCls } from "@/components/ui";
import { methodLabel } from "./labels";

export function PaymentFields({ defaultAmount, receiptRequired }: { defaultAmount?: bigint; receiptRequired?: boolean }) {
  return (
    <>
      <MoneyInput label="مبلغ" name="amount" rial={defaultAmount} />
      <DateInput label="تاریخ پرداخت" name="paidAt" defaultValue={toJalaliInput(new Date())} hint="روزی که پول جابه‌جا شد؛ نرخ دلار همان روز ثبت می‌شود" />
      <Select label="روش" name="method" defaultValue="BANK_TRANSFER" options={(["BANK_TRANSFER", "CARD_TO_CARD", "CASH", "POS"] as const).map((m) => ({ value: m, label: methodLabel[m] }))} />
      <Input label="شماره پیگیری" name="reference" dir="ltr" className="text-left" inputMode="numeric" />
      <Input label="بانک مبدأ" name="bankName" placeholder="مثلاً ملت" />
      <Field label={`تصویر رسید${receiptRequired ? "" : " (اختیاری)"}`} name="receipt" hint="JPG، PNG یا PDF تا ۵ مگابایت">
        <input id="receipt" name="receipt" type="file" accept="image/jpeg,image/png,application/pdf" className={`${inputCls} py-1.5 file:ml-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1 file:text-ink`} />
      </Field>
    </>
  );
}
