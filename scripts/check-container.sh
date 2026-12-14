#!/usr/bin/env bash
set -euo pipefail
docker build -t recipebox:check .
cid=$(docker run -d --rm -p 127.0.0.1:8080:8080 -e AUTH_MODE=firebase \
  -e GOOGLE_CLOUD_PROJECT=recipebox-517714 -e FIRESTORE_DATABASE=recipebox \
  -e FIREBASE_AUTH_DOMAIN=recipebox-517714.firebaseapp.com \
  -e FIREBASE_API_KEY=demo -e FIREBASE_APP_ID=demo recipebox:check)
trap 'docker stop "$cid" >/dev/null' EXIT
curl -fsS --retry 20 --retry-all-errors --max-time 3 --retry-delay 1 http://127.0.0.1:8080/healthz
[[ $(curl -sS -o /dev/null -w '%{http_code}' http://127.0.0.1:8080/api/favorites) == 401 ]]
