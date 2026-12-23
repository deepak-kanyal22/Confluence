#!/bin/sh
set -eu

# Fail fast instead of starting an instance that cannot authenticate users.
auth_secret="${AUTH_SECRET:-}"
if [ "${#auth_secret}" -lt 32 ]; then
	echo "AUTH_SECRET must be set to at least 32 characters." >&2
	exit 1
fi
if [ -z "${APP_URL:-}" ]; then
	echo "APP_URL must be set to the public HTTPS origin." >&2
	exit 1
fi

# Apply committed migrations before serving. Single-instance only: SQLite and
# active runs are local to this process.
./node_modules/.bin/prisma migrate deploy
exec ./node_modules/.bin/next start -H 0.0.0.0 -p "${PORT:-3000}"
