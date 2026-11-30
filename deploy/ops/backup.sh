#!/bin/sh
# Daily backup: database dump + uploaded files, kept for BACKUP_KEEP_DAYS (default 14).
# Restore steps are in docs/deploy.md.
set -eu
STAMP=$(date +%Y-%m-%d_%H%M)
DIR=/backups/$STAMP
mkdir -p "$DIR"
pg_dump --format=custom --no-owner --file="$DIR/db.dump"
tar -czf "$DIR/storage.tar.gz" -C /storage .
# a quick integrity check: the dump must list its tables
pg_restore --list "$DIR/db.dump" > /dev/null
find /backups -mindepth 1 -maxdepth 1 -type d -mtime +"${BACKUP_KEEP_DAYS:-14}" -exec rm -rf {} +
echo "$(date) backup ok: $DIR ($(du -sh "$DIR" | cut -f1))"
