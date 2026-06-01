#!/bin/sh
set -e

echo "HoliCal: applying schema + seed…"
node dist/db/seed.js

echo "HoliCal: starting server…"
exec node dist/index.js
