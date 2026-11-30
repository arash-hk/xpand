// Hourly jobs from a shell or crontab:  npm run jobs:hourly
import { runHourlyJobs } from "../src/lib/jobs";
import { db } from "../src/lib/db";

runHourlyJobs()
  .then((r) => console.log(new Date().toISOString(), JSON.stringify(r)))
  .finally(() => db.$disconnect());
