#!/bin/sh
# Ops container: installs tools once, writes the crontab, then runs crond in the foreground.
set -e
apk add --no-cache curl tzdata postgresql16-client >/dev/null
cat > /etc/crontabs/root <<CRON
# min hour  (Tehran time)
5    *    * * *  curl -fsS -H "Authorization: Bearer $CRON_SECRET" $APP_INTERNAL_URL/api/cron/hourly >> /backups/cron.log 2>&1
30   0    * * *  curl -fsS -H "Authorization: Bearer $CRON_SECRET" $APP_INTERNAL_URL/api/cron/daily  >> /backups/cron.log 2>&1
15   3    * * *  sh /ops/backup.sh >> /backups/backup.log 2>&1
CRON
echo "ops: crontab installed $(date)"
exec crond -f -l 6
