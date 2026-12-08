#!/usr/bin/env bash
set -euo pipefail

: "${APPLE_CERTIFICATE_BASE64:?Ustaw APPLE_CERTIFICATE_BASE64 w środowisku vitaup-testflight}"
: "${APPLE_CERTIFICATE_PASSWORD:?Ustaw APPLE_CERTIFICATE_PASSWORD w środowisku vitaup-testflight}"
: "${APPLE_PROFILE_BASE64:?Ustaw APPLE_PROFILE_BASE64 w środowisku vitaup-testflight}"
: "${RUNNER_TEMP:?Skrypt jest uruchamiany przez GitHub Actions}"

work="$(mktemp -d "$RUNNER_TEMP/vitaup-sign.XXXXXXXX")"
keychain="$work/signing.keychain-db"
profile_install=
cleanup() {
  if [[ -n "$profile_install" ]]; then rm -f "$profile_install"; fi
  security delete-keychain "$keychain" >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT
umask 077

bundle="$(node -p "require('./capacitor.config.json').appId")"
python3 - "$work" <<'PY'
import base64
import os
import pathlib
import sys

work = pathlib.Path(sys.argv[1])
for variable, filename in [
    ('APPLE_CERTIFICATE_BASE64', 'certificate.p12'),
    ('APPLE_PROFILE_BASE64', 'profile.mobileprovision'),
]:
    try:
        (work / filename).write_bytes(base64.b64decode(''.join(os.environ[variable].split()), validate=True))
    except ValueError:
        raise SystemExit(f'Niepoprawny format Base64 w {variable}')
PY
unset APPLE_CERTIFICATE_BASE64 APPLE_PROFILE_BASE64
security cms -D -i "$work/profile.mobileprovision" > "$work/profile.plist"
python3 - "$work" "$bundle" <<'PY'
from datetime import datetime, timezone
from pathlib import Path
import plistlib
import re
import sys

work = Path(sys.argv[1])
bundle = sys.argv[2]
with (work / 'profile.plist').open('rb') as file:
    profile = plistlib.load(file)
teams = profile.get('TeamIdentifier', [])
if len(teams) != 1 or not re.fullmatch(r'[A-Z0-9]{10}', teams[0]):
    raise SystemExit('Profil nie wskazuje jednego zespołu Apple Developer.')
team = teams[0]
if profile.get('Entitlements', {}).get('application-identifier') != f'{team}.{bundle}':
    raise SystemExit('Profil dystrybucji nie pasuje do identyfikatora VitaUp.')
if profile.get('ProvisionedDevices') or profile.get('ProvisionsAllDevices') or profile.get('Entitlements', {}).get('get-task-allow') is not False:
    raise SystemExit('Użyj profilu dystrybucji App Store dla VitaUp.')
expiration = profile.get('ExpirationDate')
if not expiration or expiration.replace(tzinfo=timezone.utc) <= datetime.now(timezone.utc):
    raise SystemExit('Profil dystrybucji wygasł.')
uuid = profile.get('UUID', '')
if not re.fullmatch(r'[a-fA-F0-9-]{36}', uuid):
    raise SystemExit('Nieprawidłowy identyfikator profilu podpisywania.')

(work / 'team').write_text(team)
(work / 'profile-uuid').write_text(uuid)
with (work / 'export.plist').open('wb') as file:
    plistlib.dump({
        'method': 'app-store-connect',
        'destination': 'export',
        'signingStyle': 'manual',
        'signingCertificate': 'Apple Distribution',
        'teamID': team,
        'provisioningProfiles': {bundle: uuid},
        'manageAppVersionAndBuildNumber': False,
    }, file)
PY
team="$(cat "$work/team")"
uuid="$(cat "$work/profile-uuid")"
keychain_password="$(openssl rand -hex 32)"
security create-keychain -p "$keychain_password" "$keychain"
security set-keychain-settings -l -u -t 21600 "$keychain"
security unlock-keychain -p "$keychain_password" "$keychain"
security import "$work/certificate.p12" -P "$APPLE_CERTIFICATE_PASSWORD" -f pkcs12 \
  -k "$keychain" -T /usr/bin/codesign -T /usr/bin/security
unset APPLE_CERTIFICATE_PASSWORD
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$keychain_password" "$keychain"
security list-keychains -d user -s "$keychain"

profiles="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
mkdir -p "$profiles"
profile_install="$profiles/$uuid.mobileprovision"
cp "$work/profile.mobileprovision" "$profile_install"

xcodebuild \
  -project ios/App/App.xcodeproj \
  -scheme VitaUp \
  -configuration Release \
  -destination 'generic/platform=iOS' \
  -archivePath "$work/VitaUp.xcarchive" \
  "CURRENT_PROJECT_VERSION=${GITHUB_RUN_NUMBER:?}.${GITHUB_RUN_ATTEMPT:?}" \
  "DEVELOPMENT_TEAM=$team" CODE_SIGN_STYLE=Manual 'CODE_SIGN_IDENTITY=Apple Distribution' \
  "PROVISIONING_PROFILE_SPECIFIER=$uuid" "OTHER_CODE_SIGN_FLAGS=--keychain $keychain" \
  archive

export_dir="$RUNNER_TEMP/vitaup-export"
mkdir -p "$export_dir"
xcodebuild -exportArchive -archivePath "$work/VitaUp.xcarchive" \
  -exportOptionsPlist "$work/export.plist" -exportPath "$export_dir"
shopt -s nullglob
ipas=("$export_dir"/*.ipa)
if [[ "${#ipas[@]}" -ne 1 ]]; then
  echo 'Oczekiwano jednego podpisanego pliku IPA VitaUp.' >&2
  exit 1
fi
if [[ "${ipas[0]}" != "$export_dir/VitaUp.ipa" ]]; then
  mv "${ipas[0]}" "$export_dir/VitaUp.ipa"
fi
