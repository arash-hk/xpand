// Hourly jobs (USD rate, meeting-room reminders):  curl -H "Authorization: Bearer $CRON_SECRET" https://<host>/api/cron/hourly
import { cronAuthorized } from "@/lib/cron-auth";
import { runHourlyJobs } from "@/lib/jobs";

export async function GET(request: Request) {
  if (!cronAuthorized(request)) return new Response("Unauthorized", { status: 401 });
  return Response.json({ ok: true, at: new Date().toISOString(), ...(await runHourlyJobs()) });
}
