// Fetch and store the USD rate once:  npm run jobs:rate  (hourly from crontab)
import { fetchAndStoreRate } from "../src/lib/rates";
import { db } from "../src/lib/db";

fetchAndStoreRate()
  .then((r) => console.log(new Date().toISOString(), "error" in r ? r.error : `${r.rate} (${r.source})`))
  .finally(() => db.$disconnect());
