#!/bin/bash
set -euo pipefail
device=$(xcrun simctl list devices booted --json | jq -er '[.devices[][] | select(.state=="Booted" and (.name|startswith("iPhone")))][0].udid')
source_app="$RUNNER_TEMP/vitaup-derived/Build/Products/Debug-iphonesimulator/App.app"
app="$RUNNER_TEMP/VitaUpJournalProbe.app"
ditto "$source_app" "$app"
config="$app/capacitor.config.json"
jq '.server={url:"http://127.0.0.1:8765",cleartext:true}' "$config" > "$RUNNER_TEMP/probe-config.json"
cp "$RUNNER_TEMP/probe-config.json" "$config"
/usr/libexec/PlistBuddy -c 'Add :NSAppTransportSecurity dict' "$app/Info.plist" || true
/usr/libexec/PlistBuddy -c 'Add :NSAppTransportSecurity:NSAllowsLocalNetworking bool true' "$app/Info.plist"
codesign --force --sign - "$app"
log="$RUNNER_TEMP/vitaup-journal-probe.log"
node tools/vitaup-local/server.js --ios-probe > "$log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
for i in {1..20}; do curl -fsS http://127.0.0.1:8765/config.js >/dev/null && break; sleep 1; done
xcrun simctl terminate "$device" pl.knoflow.vitaup || true
xcrun simctl install "$device" "$app"
xcrun simctl launch "$device" pl.knoflow.vitaup
for i in {1..90}; do
  if grep -q '^IOS_PROBE_PASS$' "$log"; then echo 'WKWebView: zapis i odczyt posiłku po przeładowaniu OK'; exit 0; fi
  if grep '^IOS_PROBE_FAIL' "$log"; then exit 1; fi
  sleep 1
done
echo 'WKWebView nie potwierdził testu lokalnego zapisu.' >&2
exit 1
