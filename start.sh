#!/bin/sh
# Starts the backend and the website together. Press Ctrl+C to stop both.
cd "$(dirname "$0")"
[ -d backend/venv ] && [ -d frontend/node_modules ] || sh install.sh || exit 1
(cd backend && exec venv/bin/python run.py) & API=$!
trap 'kill $API 2>/dev/null' EXIT INT TERM
cd frontend && npm run dev
