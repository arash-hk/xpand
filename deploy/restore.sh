#!/bin/sh
# Restore a backup folder made by deploy/ops/backup.sh.  Usage (on the server, in the project folder):
#   sh deploy/restore.sh backups/2026-12-01_0315
# Stops the app, replaces the database and uploaded files, starts the app again.
set -eu
SRC=${1:?usage: sh deploy/restore.sh backups/<folder>}
C="docker compose -f docker-compose.prod.yml"
[ -f "$SRC/db.dump" ] || { echo "no db.dump in $SRC"; exit 1; }
echo "This REPLACES the current database and files with $SRC. Type yes to continue:"; read ans; [ "$ans" = "yes" ] || exit 1
$C stop app ops
$C exec -T db sh -c 'dropdb -U "$POSTGRES_USER" --if-exists "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" "$POSTGRES_DB"'
$C exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner' < "$SRC/db.dump"
$C run --rm --no-deps -v "$(pwd)/$SRC:/restore:ro" --entrypoint sh app -c 'rm -rf /app/storage/* && tar -xzf /restore/storage.tar.gz -C /app/storage'
$C start app ops
echo "restored from $SRC"
