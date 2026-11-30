// Nightly entry point for an external scheduler (server crontab, uptime pinger, etc.):
//   curl -H "Authorization: Bearer $CRON_SECRET" https://<host>/api/cron/daily
import { cronAuthorized } from "@/lib/cron-auth";
import { runDailyJobs } from "@/lib/jobs";

export async function GET(request: Request) {
  if (!cronAuthorized(request)) return new Response("Unauthorized", { status: 401 });
  const result = await runDailyJobs();
  return Response.json({ ok: true, at: new Date().toISOString(), ...result });
}
