// Nightly entry point for an external scheduler (server crontab, uptime pinger, etc.):
//   curl -H "Authorization: Bearer $CRON_SECRET" https://<host>/api/cron/daily
import { timingSafeEqual } from "node:crypto";
import { runDailyJobs } from "@/lib/jobs";

function authorized(header: string | null) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16 || !header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  if (!authorized(request.headers.get("authorization"))) return new Response("Unauthorized", { status: 401 });
  const result = await runDailyJobs();
  return Response.json({ ok: true, at: new Date().toISOString(), ...result });
}
