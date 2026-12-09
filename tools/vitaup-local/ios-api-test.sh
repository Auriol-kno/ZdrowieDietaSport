#!/bin/bash
set -euo pipefail
scratch=$(mktemp -d)
npm install --prefix "$scratch" pg @embedded-postgres/darwin-x64@17.12.0-beta.19
pkg="$scratch/node_modules/@embedded-postgres/darwin-x64"
node "$pkg/scripts/hydrate-symlinks.js"
curl --fail --silent --show-error --location https://github.com/PostgREST/postgrest/releases/download/v16.7/postgrest-v16.7-macos-x86-64.tar.xz -o "$scratch/rest.tar.xz"
tar -xJf "$scratch/rest.tar.xz" -C "$scratch"
"$pkg/native/bin/initdb" -D "$scratch/data" -A trust --no-locale -E UTF8
"$pkg/native/bin/pg_ctl" -D "$scratch/data" -l "$scratch/pg.log" -o "-c unix_socket_directories='' -p 29871 -c listen_addresses=127.0.0.1" start
trap '"$pkg/native/bin/pg_ctl" -D "$scratch/data" stop' EXIT
NODE_PATH="$scratch/node_modules" VITAUP_IOS_API=1 POSTGREST_BIN="$scratch/postgrest" node supabase/tests/journal-protocol.cjs 127.0.0.1 29871
