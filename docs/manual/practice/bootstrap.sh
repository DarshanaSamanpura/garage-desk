#!/bin/sh
# Set up Nissan in the manual's database as on a new deployment (the backend on :8102 must be running).
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
cd "$HERE/../../../backend"
export APP_DB_URL=$(grep -E '^APP_DB_URL=' .env | cut -d= -f2- | sed 's#/garage_desk$#/garage_desk_manual#')
PY=.venv/Scripts/python.exe
P="import getpass,sys,runpy; getpass.getpass=lambda *a,**k:'GarageDesk#2026'"
curl -s -X POST http://localhost:8102/api/register -H "Content-Type: application/json" -d '{"email":"ceo@nissan.example","password":"GarageDesk#2026"}' > /dev/null
$PY -m scripts.authz_grant --email ceo@nissan.example --tenant Nissan --group tenant_admins --capabilities "*" > /dev/null
$PY -c "$P; sys.argv=['x','--url','http://localhost:8102','--email','ceo@nissan.example']; runpy.run_module('scripts.garage_groups', run_name='__main__')" > /dev/null
$PY -m scripts.org_import --email ceo@nissan.example --template garagedesk_nissan > /dev/null
$PY -c "$P; sys.argv=['x','--url','http://localhost:8102','--email','ceo@nissan.example']; runpy.run_module('scripts.garage_org', run_name='__main__')" > /dev/null
$PY "$HERE/people.py"
$PY "$HERE/labour.py" --email ceo@nissan.example
echo bootstrap done
