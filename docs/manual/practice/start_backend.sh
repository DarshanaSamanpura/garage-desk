#!/bin/sh
# The manual's copy of Garage Desk: its own database and fabric, port 8102. The AI is on: it
# uses the model key and models in backend/.env (switched on 2026-10-16 at the developer's request).
cd "$(dirname "$0")/../../../backend"
APP_DB_URL=$(grep -E '^APP_DB_URL=' .env | cut -d= -f2- | sed 's#/garage_desk$#/garage_desk_manual#')
export APP_DB_URL
export FABRIC_NAME=garagedesk_manual
export APP_BASE_URL=http://localhost:5182
exec .venv/Scripts/python.exe -m uvicorn agent.server:app --port 8102
