#!/usr/bin/env bash
set -euo pipefail

# Certyfikat podaje się na jeden z dwóch sposobów:
#  1) APPLE_DIST_CER_BASE64 + APPLE_DIST_KEY_BASE64: certyfikat Apple (.cer) i klucz prywatny (.key/.pem);
#     paczka .p12 powstaje na runnerze z jednorazowym hasłem, więc żadne hasło nie jest potrzebne,
#  2) APPLE_CERTIFICATE_BASE64 + APPLE_CERTIFICATE_PASSWORD: gotowy plik .p12 i jego hasło.
if [[ -n "${APPLE_DIST_CER_BASE64:-}" || -n "${APPLE_DIST_KEY_BASE64:-}" ]]; then
  : "${APPLE_DIST_CER_BASE64:?Ustaw też APPLE_DIST_CER_BASE64 (plik distribution.cer) w środowisku vitaup-testflight}"
  : "${APPLE_DIST_KEY_BASE64:?Ustaw też APPLE_DIST_KEY_BASE64 (plik distribution.key) w środowisku vitaup-testflight}"
  cert_mode=pair
else
  : "${APPLE_CERTIFICATE_BASE64:?Ustaw APPLE_DIST_CER_BASE64 i APPLE_DIST_KEY_BASE64 albo APPLE_CERTIFICATE_BASE64 w środowisku vitaup-testflight}"
  : "${APPLE_CERTIFICATE_PASSWORD:?Ustaw APPLE_CERTIFICATE_PASSWORD w środowisku vitaup-testflight}"
  cert_mode=p12
fi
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
python3 - "$work" "$cert_mode" <<'PY'
import base64
import os
import pathlib
import sys

work = pathlib.Path(sys.argv[1])
files = [('APPLE_PROFILE_BASE64', 'profile.mobileprovision')]
if sys.argv[2] == 'pair':
    files += [('APPLE_DIST_CER_BASE64', 'certificate.raw'), ('APPLE_DIST_KEY_BASE64', 'key.raw')]
else:
    files += [('APPLE_CERTIFICATE_BASE64', 'certificate.p12')]
for variable, filename in files:
    try:
        (work / filename).write_bytes(base64.b64decode(''.join(os.environ[variable].split()), validate=True))
    except ValueError:
        raise SystemExit(f'Niepoprawny format Base64 w {variable}')
PY
unset APPLE_CERTIFICATE_BASE64 APPLE_PROFILE_BASE64 APPLE_DIST_CER_BASE64 APPLE_DIST_KEY_BASE64

if [[ "$cert_mode" == pair ]]; then
  # Systemowy /usr/bin/openssl (LibreSSL) tworzy .p12 w formacie, który odczytuje Keychain macOS.
  ssl=/usr/bin/openssl
  if ! "$ssl" x509 -inform DER -in "$work/certificate.raw" -out "$work/certificate.pem" 2>/dev/null \
    && ! "$ssl" x509 -in "$work/certificate.raw" -out "$work/certificate.pem" 2>/dev/null; then
    echo 'APPLE_DIST_CER_BASE64 nie zawiera certyfikatu (.cer z portalu Apple Developer).' >&2
    exit 1
  fi
  if ! "$ssl" pkey -in "$work/key.raw" -passin pass: -out "$work/key.pem" 2>/dev/null \
    && ! "$ssl" pkey -inform DER -in "$work/key.raw" -passin pass: -out "$work/key.pem" 2>/dev/null; then
    echo 'APPLE_DIST_KEY_BASE64 nie zawiera niezaszyfrowanego klucza prywatnego (.key / .pem).' >&2
    exit 1
  fi
  rm -f "$work/key.raw" "$work/certificate.raw"
  cert_pub="$("$ssl" x509 -in "$work/certificate.pem" -noout -pubkey | "$ssl" pkey -pubin -outform DER | shasum -a 256)"
  key_pub="$("$ssl" pkey -in "$work/key.pem" -pubout -outform DER | shasum -a 256)"
  if [[ "$cert_pub" != "$key_pub" ]]; then
    echo 'Klucz prywatny nie pasuje do certyfikatu. Użyj pary distribution.key + distribution.cer z tego samego folderu.' >&2
    exit 1
  fi
  APPLE_CERTIFICATE_PASSWORD="$("$ssl" rand -hex 24)"
  P12_PASS="$APPLE_CERTIFICATE_PASSWORD" "$ssl" pkcs12 -export -name 'Apple Distribution' \
    -inkey "$work/key.pem" -in "$work/certificate.pem" -out "$work/certificate.p12" -passout env:P12_PASS
  rm -f "$work/key.pem" "$work/certificate.pem"
  echo 'Paczka .p12 utworzona na runnerze z certyfikatu i klucza.'
fi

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
security find-identity -v -p codesigning "$keychain" > "$work/identities.txt"
python3 - "$work" <<'PY'
import hashlib
import plistlib
import sys
from pathlib import Path

work = Path(sys.argv[1])
with (work / 'profile.plist').open('rb') as file:
    profile = plistlib.load(file)
identities = (work / 'identities.txt').read_text().upper()
if not any(hashlib.sha1(cert).hexdigest().upper() in identities for cert in profile.get('DeveloperCertificates', [])):
    raise SystemExit('Certyfikat nie jest w profilu VitaUp. Utwórz profil ponownie i zaznacz ten certyfikat Apple Distribution.')
print('Certyfikat i profil VitaUp pasują do siebie.')
PY

profiles="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
mkdir -p "$profiles"
profile_install="$profiles/$uuid.mobileprovision"
cp "$work/profile.mobileprovision" "$profile_install"

# Ręczny podpis ustawiamy tylko w konfiguracji Release celu aplikacji „App”.
# Przekazanie profilu w wierszu poleceń xcodebuild objęłoby też pakiety SPM
# (np. Capacitor), które nie przyjmują profilu i przerywają archiwizację.
python3 - ios/App/App.xcodeproj/project.pbxproj "$team" "$uuid" <<'PY'
import re
import sys
from pathlib import Path

path, team, uuid = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
text = path.read_text(encoding='utf-8')
target = re.search(r'buildConfigurationList = (\w+) /\* Build configuration list for PBXNativeTarget "App" \*/', text)
if not target:
    raise SystemExit('Nie znaleziono celu App w projekcie iOS.')
config_list = re.search(re.escape(target.group(1)) + r' /\* [^*]+ \*/ = \{.*?buildConfigurations = \((.*?)\);', text, re.S)
release = re.search(r'(\w+) /\* Release \*/', config_list.group(1)) if config_list else None
if not release:
    raise SystemExit('Nie znaleziono konfiguracji Release celu App.')
block = re.search(re.escape(release.group(1)) + r' /\* Release \*/ = \{.*?buildSettings = \{', text, re.S)
if not block:
    raise SystemExit('Nie znaleziono ustawień Release celu App.')
signing = (
    '\n\t\t\t\tCODE_SIGN_IDENTITY = "Apple Distribution";'
    f'\n\t\t\t\tDEVELOPMENT_TEAM = {team};'
    f'\n\t\t\t\tPROVISIONING_PROFILE_SPECIFIER = "{uuid}";'
)
start, end = block.end(), text.index('};', block.end())
settings = re.sub(r'\n\t*(CODE_SIGN_STYLE|CODE_SIGN_IDENTITY|DEVELOPMENT_TEAM|PROVISIONING_PROFILE_SPECIFIER|PROVISIONING_PROFILE)(\[[^]]*\])? = [^;]*;', '', text[start:end])
settings = '\n\t\t\t\tCODE_SIGN_STYLE = Manual;' + signing + settings
path.write_text(text[:start] + settings + text[end:], encoding='utf-8')
print('Podpis ręczny ustawiony dla celu App (Release).')
PY

xcodebuild \
  -project ios/App/App.xcodeproj \
  -scheme VitaUp \
  -configuration Release \
  -destination 'generic/platform=iOS' \
  -archivePath "$work/VitaUp.xcarchive" \
  "CURRENT_PROJECT_VERSION=${GITHUB_RUN_NUMBER:?}.${GITHUB_RUN_ATTEMPT:?}" \
  "OTHER_CODE_SIGN_FLAGS=--keychain $keychain" \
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
