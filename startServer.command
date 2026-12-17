#!/bin/sh
# The Module Factory's starter for macOS and Linux: double-click it (on Linux, or run
# sh startServer.command) to serve this folder on http://localhost:8001/ with Python and open its
# page in the browser. Close the window (or press Ctrl+C) to stop.
cd "$(dirname "$0")" || exit 1
if ! command -v python3 >/dev/null 2>&1; then
  echo 'The Module Factory needs Python 3 to serve its folder: get it from https://www.python.org/'
  exit 1
fi
echo 'Serving the Module Factory on http://localhost:8001/ - close this window to stop.'
(sleep 1; open http://localhost:8001/ 2>/dev/null || xdg-open http://localhost:8001/ >/dev/null 2>&1) &
exec python3 -m http.server 8001
