// Where the gateway sends the member back. Verifies server-side, then shows the result in the panel.
import { NextResponse, type NextRequest } from "next/server";
import { settleOnlinePayment } from "@/lib/gateway";

export async function GET(request: NextRequest) {
  const authority = request.nextUrl.searchParams.get("authority") ?? request.nextUrl.searchParams.get("Authority");
  const status = request.nextUrl.searchParams.get("status") ?? request.nextUrl.searchParams.get("Status");
  const back = new URL("/panel/invoices", request.url);
  if (!authority) {
    back.searchParams.set("pay", "error");
    return NextResponse.redirect(back);
  }
  const r = await settleOnlinePayment(authority, status);
  back.searchParams.set("pay", r.ok ? "ok" : "failed");
  return NextResponse.redirect(back);
}
