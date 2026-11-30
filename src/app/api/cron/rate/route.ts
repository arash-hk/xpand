// Hourly USD free-market rate:  curl -H "Authorization: Bearer $CRON_SECRET" https://<host>/api/cron/rate
import { cronAuthorized } from "@/lib/cron-auth";
import { fetchAndStoreRate } from "@/lib/rates";

export async function GET(request: Request) {
  if (!cronAuthorized(request)) return new Response("Unauthorized", { status: 401 });
  const r = await fetchAndStoreRate();
  return Response.json("error" in r ? { ok: false, error: r.error } : { ok: true, rate: r.rate.toString(), source: r.source }, { status: "error" in r ? 502 : 200 });
}
