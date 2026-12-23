#!/bin/bash
# Start the Mahorat standalone server in desktop mode on 127.0.0.1:3999 with a fresh data dir.
# Usage: serve.sh [fresh]   -> prints the start URL
set -e
DIR=/home/user/build/mahorat-site/.next/standalone
DATA=/tmp/review-data
if [ -f /tmp/review-server.pid ]; then kill $(cat /tmp/review-server.pid) 2>/dev/null || true; for i in $(seq 1 20); do kill -0 $(cat /tmp/review-server.pid) 2>/dev/null || break; sleep 0.3; done; fi
if [ "$1" = "fresh" ]; then rm -rf "$DATA"; fi
mkdir -p "$DATA"
TOKEN=REVIEW_TOKEN_SET_LOCALLY
cd "$DIR"
env -i PATH="$PATH" HOME=/tmp/review-home NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=127.0.0.1 PORT=3999 \
  MAHORAT_DESKTOP=1 MAHORAT_LICENSE_PUBLIC_KEY="$(cat /path/to/test-public-key.pem)" MAHORAT_LAUNCH_TOKEN=$TOKEN MAHORAT_DATA_DIR=$DATA MAHORAT_VERSION=0.2.0 \
  APP_SECRET=$(printf 'r%.0s' {1..44}) MAHORAT_MARK=review-server-marker \
  nohup node server.js review-server-marker > /tmp/review-server.log 2>&1 &
echo $! > /tmp/review-server.pid
for i in $(seq 1 60); do curl -s -o /dev/null http://127.0.0.1:3999/learn && break; sleep 0.5; done
echo "http://127.0.0.1:3999/desktop/start?t=$TOKEN"
