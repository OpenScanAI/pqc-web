#!/usr/bin/env bash
# Builds the static GitHub Pages demo. API routes cannot run on Pages,
# so they are moved aside for the export build and restored after.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -d src/app/api ]; then
  mv src/app/api /tmp/pqc-web-api-backup
  trap 'mv /tmp/pqc-web-api-backup src/app/api' EXIT
fi

GH_PAGES=true npx next build
echo "Static export written to out/"
