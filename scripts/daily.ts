// Run the nightly jobs from a shell or crontab:  npm run jobs:daily
import { runDailyJobs } from "../src/lib/jobs";
import { db } from "../src/lib/db";

runDailyJobs()
  .then((r) => console.log(new Date().toISOString(), JSON.stringify(r)))
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
