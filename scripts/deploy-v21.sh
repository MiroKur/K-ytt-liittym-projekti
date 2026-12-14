#!/usr/bin/env bash
# Aja vain hyväksytystä main-versiosta. Älä tulosta Web API -avainta lokiin.
set -euo pipefail
sha=${1:?Anna hyväksytty 40-merkkinen Git SHA}
[[ "$sha" =~ ^[0-9a-f]{40}$ ]]
if [[ "${2:-}" == --trigger ]]; then
  [[ "${SOURCE_BRANCH:-}" == main ]]
else
  [[ $(git rev-parse HEAD) == "$sha" && -z $(git status --porcelain) ]]
fi
# Sekä paikallinen että jatkuva julkaisu tarkistavat saman SHA:n testituloksen.
python3 scripts/release-check.py "$sha"
project=recipebox-517714
service=recipebox-v21
region=europe-north1
if [[ "${2:-}" != --trigger ]]; then
  read -rp "reCAPTCHA Enterprise site key: " RECAPTCHA_SITE_KEY
  read -rsp 'Firebase Web API key: ' FIREBASE_API_KEY
  echo
  read -rp "Julkaistaanko $sha julkiseen palveluun $service? Kirjoita JULKAISE: " approval
  [[ "$approval" == JULKAISE ]]
fi
[[ "${FIREBASE_API_KEY:-}" =~ ^[a-zA-Z0-9_-]{20,100}$ ]]
[[ "${RECAPTCHA_SITE_KEY:-}" =~ ^[a-zA-Z0-9_-]{20,100}$ ]]
envfile=$(mktemp)
trap 'rm -f "$envfile"' EXIT
cat > "$envfile" <<YAML
AUTH_MODE: "firebase"
STORAGE_BACKEND: "firestore"
FIRESTORE_DATABASE: "recipebox"
GOOGLE_CLOUD_PROJECT: "$project"
GOOGLE_CLOUD_LOCATION: "global"
GEMINI_MODEL: "gemini-3.5-flash"
AI_GLOBAL_DAILY_LIMIT: "125"
RECAPTCHA_SITE_KEY: "$RECAPTCHA_SITE_KEY"
ALLOW_GUEST_AI: "false"
AI_OWNER_RESERVE: "100"
AI_SHARED_DAILY_LIMIT: "25"
FIREBASE_AUTH_DOMAIN: "recipebox-517714.firebaseapp.com"
FIREBASE_APP_ID: "1:1010930032595:web:d737da919e644c959d5926"
FIREBASE_API_KEY: "$FIREBASE_API_KEY"
YAML
unset FIREBASE_API_KEY
# Käytä vain määritellyn version lähteitä. Cloud Buildin triggerissä ei ole .git-kansiota.
if [[ "${2:-}" == --trigger ]]; then
  source_args=(--image="europe-north1-docker.pkg.dev/$project/cloud-run-source-deploy/$service:$sha")
else
  source_args=(--source=.)
fi
gcloud run deploy "$service" "${source_args[@]}" --project="$project" --region="$region" \
  --service-account="recipebox-runtime@$project.iam.gserviceaccount.com" \
  --no-iap --no-invoker-iam-check --min-instances=0 --max-instances=1 \
  --memory=512Mi --cpu=1 --timeout=60 --concurrency=10 \
  --env-vars-file="$envfile" --update-labels="source-sha=$sha" \
  --startup-probe='httpGet.path=/healthz,initialDelaySeconds=0,timeoutSeconds=2,periodSeconds=5,failureThreshold=12'
