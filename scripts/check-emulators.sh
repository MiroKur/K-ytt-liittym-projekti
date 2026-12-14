#!/usr/bin/env bash
# Suorita puhtaassa testiympäristössä. Ei lue .env-tiedostoa.
set -euo pipefail
tmp=$(mktemp -d)
curl -fsSL --retry 3 https://storage.googleapis.com/firebase-preview-drop/emulator/cloud-firestore-emulator-v1.19.8.jar -o "$tmp/store.jar"
echo "9d43599ed6151199e8d604dc87fac51218e49e5f3a48519b1ae560bbe5e3382d  $tmp/store.jar" | sha256sum -c -
java -jar "$tmp/store.jar" --host 127.0.0.1 --port 8787 >"$tmp/store.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; rm -rf "$tmp"' EXIT
for n in {1..30}; do
  kill -0 "$pid"
  if curl -fsS http://127.0.0.1:8787/ >/dev/null 2>&1; then break; fi
  sleep 1
done
export FIRESTORE_EMULATOR_HOST=127.0.0.1:8787
npm run test:firestore
npx --yes firebase-tools@15.39.0 emulators:exec --project demo-recipebox --only auth "node --test tests/firebase.integration.js"
