// Date range + download link for the member CSV exports (plain GET form, no JS needed).
import { Download } from "lucide-react";
import { buttonCls, inputCls } from "@/components/styles";

export function ExportForm({ kind }: { kind: "payments" | "bookings" }) {
  return (
    <form action={`/panel/export/${kind}`} method="get" className="flex flex-wrap items-center gap-2 px-5 pb-4 text-xs text-ink-2">
      <span>خروجی اکسل از</span>
      <input name="from" placeholder="1405/01/01" dir="ltr" className={`${inputCls} h-8 w-28 text-left text-xs`} />
      <span>تا</span>
      <input name="to" placeholder="1405/12/29" dir="ltr" className={`${inputCls} h-8 w-28 text-left text-xs`} />
      <button className={buttonCls("secondary", "sm")}>
        <Download /> دانلود
      </button>
    </form>
  );
}
