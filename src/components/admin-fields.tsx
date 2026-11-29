// Inputs shared by the admin forms (server components; errors come from <ActionForm>).
import type { CurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Field, inputCls } from "@/components/ui";
import { SearchSelect, type Option } from "@/components/search-select";
import { JalaliDatePicker } from "@/components/date-picker";

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & { label: string; name: string; hint?: string; wide?: boolean };

export function Input({ label, name, hint, wide, className = "", ...rest }: InputProps) {
  return (
    <Field label={label} name={name} hint={hint} wide={wide}>
      <input id={name} name={name} className={`${inputCls} ${className}`} {...rest} />
    </Field>
  );
}

export function Select({
  label,
  name,
  options,
  defaultValue,
  empty,
  hint,
  wide,
}: {
  label: string;
  name: string;
  options: { value: string; label: string }[];
  defaultValue?: string | null;
  empty?: string;
  hint?: string;
  wide?: boolean;
}) {
  return (
    <Field label={label} name={name} hint={hint} wide={wide}>
      <select id={name} name={name} defaultValue={defaultValue ?? ""} className={inputCls}>
        {empty != null && <option value="">{empty}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function Checkbox({ label, name, defaultChecked }: { label: string; name: string; defaultChecked?: boolean }) {
  return (
    <label className="flex items-center gap-2 self-end pb-2 text-sm text-ink">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="size-4 accent-brand-600" />
      {label}
    </label>
  );
}

/** Branch picker, shown only to a super admin when there is more than one branch. */
export async function BranchSelect({ user, defaultValue }: { user: CurrentUser; defaultValue?: string | null }) {
  if (user.role !== "SUPER_ADMIN" || user.viewBranchId) return null; // a picked branch in the switcher decides
  const branches = await db.branch.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } });
  if (branches.length < 2) return null;
  return <Select label="شعبه" name="branchId" defaultValue={defaultValue} options={branches.map((b) => ({ value: b.id, label: b.name }))} />;
}

/** Number input for toman amounts; the action converts to rial. */
export function MoneyInput({ label, name, rial, hint }: { label: string; name: string; rial?: bigint | null; hint?: string }) {
  return (
    <Input
      label={`${label} (تومان)`}
      name={name}
      inputMode="numeric"
      dir="ltr"
      className="text-left"
      defaultValue={rial != null ? String(rial / 10n) : undefined}
      hint={hint}
    />
  );
}

export function DateInput({ label, name, defaultValue, hint }: { label: string; name: string; defaultValue?: string; hint?: string }) {
  return (
    <Field label={label} name={name} hint={hint ?? "تقویم را باز کنید یا تایپ کنید، مثل ۱۴۰۵/۰۹/۰۸"}>
      <JalaliDatePicker name={name} defaultValue={defaultValue} />
    </Field>
  );
}

/** Searchable select for long lists (members, brands, spaces). */
export function Choice({ label, name, options, defaultValue, empty, placeholder, hint, wide, disabled }: { label: string; name: string; options: Option[]; defaultValue?: string | null; empty?: string; placeholder?: string; hint?: string; wide?: boolean; disabled?: boolean }) {
  return (
    <Field label={label} name={name} hint={hint} wide={wide}>
      <SearchSelect name={name} options={options} defaultValue={defaultValue} emptyLabel={empty} placeholder={placeholder} disabled={disabled} />
    </Field>
  );
}
