#!/bin/sh
# The manual's copy of the screens: Vite on :5182, proxying to the manual's backend on :8102.
cd "$(dirname "$0")/../../../frontend"
BACKEND_URL=http://localhost:8102 exec npx vite --port 5182 --strictPort
