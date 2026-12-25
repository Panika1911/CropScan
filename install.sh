#!/bin/sh
# Installs the backend and the website. Needs Python 3.12+ and Node 22+.
set -e
cd "$(dirname "$0")"
PY=""
for p in python3.13 python3.12 python3.14 python3; do
  if command -v $p >/dev/null 2>&1 && $p -c 'import sys; sys.exit(sys.version_info < (3, 12))'; then PY=$p; break; fi
done
[ -n "$PY" ] || { echo "Install Python 3.12 or newer from python.org, then run this again."; exit 1; }
command -v npm >/dev/null 2>&1 || { echo "Install Node.js 22 or newer from nodejs.org, then run this again."; exit 1; }
(cd backend && $PY -m venv venv && venv/bin/pip install -q -r requirements-dev.txt)
(cd frontend && npm install)
echo "Done. Now run '2 Backend' and '3 Website', then open http://localhost:5173"
