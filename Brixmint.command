#!/bin/bash
# Brixmint launcher for macOS. Double-click in Finder (run `chmod +x Brixmint.command` once if macOS says
# it cannot be opened). Starts the local server in the background if needed, then opens Brixmint in its
# own app window (Google Chrome or Microsoft Edge app mode), else in the default browser.
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

URL="http://localhost:5178"
LOG="${TMPDIR:-/tmp}/brixmint-server.log"
is_up() { curl -s -o /dev/null --max-time 1 "http://127.0.0.1:5178/"; }

if ! is_up; then
  if ! command -v node >/dev/null 2>&1; then
    echo "Brixmint needs Node.js. Install the LTS version from https://nodejs.org and open Brixmint again."
    open "https://nodejs.org"
    exit 1
  fi
  if [ ! -d node_modules ]; then
    echo "First start: installing the parts Brixmint needs (1-2 minutes)..."
    npm install || { echo "Install failed. Check your internet connection and try again."; exit 1; }
    node scripts/build.mjs || exit 1
  elif [ ! -f dist/index.html ]; then
    node scripts/build.mjs || exit 1
  fi
  echo "Starting Brixmint..."
  nohup node server/index.ts >"$LOG" 2>&1 &
  disown
  for _ in $(seq 1 40); do is_up && break; sleep 0.5; done
  if ! is_up; then
    echo "Brixmint did not start within 20 seconds. Details: $LOG"
    exit 1
  fi
fi

app_exists() { [ -d "/Applications/$1.app" ] || [ -d "$HOME/Applications/$1.app" ]; }
if app_exists "Google Chrome"; then
  open -na "Google Chrome" --args --app="$URL"
elif app_exists "Microsoft Edge"; then
  open -na "Microsoft Edge" --args --app="$URL"
else
  open "$URL"
fi
echo "Brixmint is running at $URL. You can close this Terminal window."
echo "To stop it later: lsof -ti tcp:5178 | xargs kill"
