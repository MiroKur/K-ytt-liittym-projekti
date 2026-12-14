#!/usr/bin/env bash
# Suorita projektin juuresta Google Cloud Shellissä.
set -euo pipefail
project=recipebox-517714
region=europe-north1
service=recipebox-v2
runtime="recipebox-runtime@$project.iam.gserviceaccount.com"
cloud() { gcloud "$@" --project="$project"; }
number=$(cloud projects describe "$project" --format='value(projectNumber)')
[[ $number =~ ^[0-9]+$ ]]
account=$(gcloud auth list --filter=status:ACTIVE --format='value(account)')
audience="/projects/$number/locations/$region/services/$service"
apis=(run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
      firestore.googleapis.com aiplatform.googleapis.com iap.googleapis.com iam.googleapis.com)

confirm() {
  read -r -p "$1 Kirjoita KYLLÄ jatkaaksesi: " answer
  [[ $answer == KYLLÄ ]] || exit 1
}
url() {
  cloud run services describe "$service" --region="$region" --format='value(status.url)'
}
database() {
  cloud firestore databases describe --database=recipebox --format='yaml(name,locationId,type)'
}
case "${1:-}" in
  check)
    export CLOUDSDK_CORE_DISABLE_PROMPTS=1
    echo "Tili $account | projekti $project | IAP_AUDIENCE=$audience"
    cloud services list --enabled --format='value(config.name)' | sort
    database
    cloud iam service-accounts describe "$runtime" --format='yaml(email,disabled)'
    for member in "serviceAccount:$runtime" "user:$account"; do
      echo "$member"
      cloud projects get-iam-policy "$project" --flatten='bindings[].members' \
        --filter="bindings.members=$member" --format='table(bindings.role,bindings.condition.expression)'
    done
    # Estä gcloudin automaattiset käyttöönottokehotteet tarkistuksessa.
    cloud run services list --region="$region" || echo "Tarkista Run API ja oikeudet."
    cloud builds get-default-service-account || echo "Tarkista Cloud Build API ja oikeudet."
    ;;
  enable)
    echo "${apis[*]}"
    confirm "Ota tarvittavat API:t käyttöön projektissa $project?"
    cloud services enable "${apis[@]}"
    ;;
  deploy)
    database
    [[ $(cloud firestore databases describe --database=recipebox --format='value(type)') == FIRESTORE_NATIVE ]]
    existing=$(cloud run services list --region="$region" --format='value(metadata.name)')
    if grep -Fxq "$service" <<< "$existing"; then
      echo "Palvelu on jo olemassa. Tarkista se Cloud Runissa ennen päivitystä."
      url
      exit 1
    fi
    echo "Cloud Buildin rakennustili"
    cloud builds get-default-service-account
    gcloud meta list-files-for-upload
    confirm "Julkaise $service alueelle $region IAP-suojattuna? Koonti ja käyttö voivat maksaa."
    cloud run deploy "$service" --source=. --region="$region" --service-account="$runtime" \
      --no-allow-unauthenticated --invoker-iam-check --iap \
      --min-instances=0 --max-instances=1 --concurrency=10 --memory=512Mi --cpu=1 --timeout=60 \
      --set-env-vars="AUTH_MODE=iap,STORAGE_BACKEND=firestore,FIRESTORE_DATABASE=recipebox,GOOGLE_CLOUD_PROJECT=$project,GOOGLE_CLOUD_LOCATION=global,GEMINI_MODEL=gemini-3.5-flash,IAP_AUDIENCE=$audience" \
      --startup-probe='httpGet.path=/healthz,initialDelaySeconds=0,timeoutSeconds=2,periodSeconds=5,failureThreshold=12'
    ;;
  access)
    [[ $account == *@* && $account != *.gserviceaccount.com ]]
    url
    confirm "Anna IAP-agentille Run Invoker ja tilille $account IAP-pääsy palveluun $service?"
    cloud run services add-iam-policy-binding "$service" --region="$region" \
      --member="serviceAccount:service-$number@gcp-sa-iap.iam.gserviceaccount.com" --role=roles/run.invoker
    cloud iap web add-iam-policy-binding --region="$region" --resource-type=cloud-run \
      --service="$service" --member="user:$account" --role=roles/iap.httpsResourceAccessor
    url
    ;;
  url) url ;;
  *) echo 'Valitse check, enable, deploy, access tai url'; exit 2 ;;
esac
