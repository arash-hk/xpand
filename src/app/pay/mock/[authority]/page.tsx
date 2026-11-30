// Demo stand-in for the bank's payment page (PAYMENT_GATEWAY=mock only).
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { CreditCard, ShieldCheck } from "lucide-react";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/format";
import { buttonCls } from "@/components/styles";

export default function MockBankPage(props: PageProps<"/pay/mock/[authority]">) {
  return (
    <main className="flex min-h-dvh flex-1 items-center justify-center bg-[#eef2f6] p-6">
      <Suspense fallback={null}>
        <Bank params={props.params} />
      </Suspense>
    </main>
  );
}

async function Bank({ params }: { params: PageProps<"/pay/mock/[authority]">["params"] }) {
  if ((process.env.PAYMENT_GATEWAY ?? "mock") !== "mock") notFound();
  const { authority } = await params;
  const p = await db.payment.findUnique({ where: { gatewayAuthority: authority }, include: { allocations: { include: { invoice: { select: { number: true } } } } } });
  if (!p || p.status !== "PENDING") notFound();
  const cb = (status: "OK" | "NOK") => `/api/pay/callback?authority=${authority}&status=${status}`;
  return (
    <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
      <div className="mb-5 flex items-center justify-between">
        <span className="flex items-center gap-2 font-bold text-[#1a3a5c]">
          <ShieldCheck className="size-5" /> درگاه پرداخت آزمایشی
        </span>
        <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">MOCK</span>
      </div>
      <div className="rounded-xl bg-[#f5f8fb] p-4 text-sm">
        <div className="flex justify-between">
          <span className="text-gray-500">پذیرنده</span>
          <b>اکسپند</b>
        </div>
        <div className="mt-2 flex justify-between">
          <span className="text-gray-500">بابت</span>
          <span dir="ltr">{p.allocations.map((a) => a.invoice.number).join(", ")}</span>
        </div>
        <div className="mt-3 flex justify-between border-t border-gray-200 pt-3 text-base">
          <span className="text-gray-500">مبلغ</span>
          <b>{formatMoney(p.amount)}</b>
        </div>
      </div>
      <div className="mt-4 flex items-center gap-2 rounded-xl border border-dashed border-gray-300 p-3 text-xs text-gray-500">
        <CreditCard className="size-4" /> در حالت آزمایشی کارتی وارد نمی‌شود؛ نتیجه را انتخاب کنید.
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <a href={cb("OK")} className={`${buttonCls("primary")} bg-[#1a7f4b] hover:bg-[#166b40]`}>پرداخت موفق</a>
        <a href={cb("NOK")} className={buttonCls("secondary")}>انصراف / ناموفق</a>
      </div>
    </div>
  );
}
