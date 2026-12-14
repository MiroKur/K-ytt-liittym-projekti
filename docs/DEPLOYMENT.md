# RecipeBoxin käyttöönotto Google Cloud Runissa

Tämä on ohje uuden, yksityisen testipalvelun perustamiseen. Cloud Run -osoitetta, projektin IAM-oikeuksia ja pilvitietokantaa ei ole varmennettu tässä työympäristössä. Paikallinen Docker-testi tai emulaattori ei osoita pilvijulkaisun onnistumista.

## 1. Tarkista lähdekoodi paikallisesti

Käytä Node 24:ää ja suorita komennot repositorion juuressa. Kehitystilassa käynnistä `npm run server` ja `npm run dev` eri terminaaleissa. Tuotantoversiossa sama Express-prosessi palvelee sekä Reactin `dist/`-hakemiston että API:n. Hash-reititys ei tarvitse palvelimelle erillisiä sivureittejä.

```bash
npm ci
npm run build
npm run test:unit
npx playwright install chromium firefox
npm test
git diff --check
docker build -t recipebox:check .
```

Voit kokeilla kontin käynnistymistä paikallisesti testiarvoilla. Palvelin kuuntelee osoitteessa `0.0.0.0` ja käyttää `PORT`-asetusta. Tässä esimerkissä portti julkaistaan vain omalla koneella. Älä anna kontille tunnuksia tässä testissä.

```bash
docker run --rm -p 127.0.0.1:8080:8080 \
  -e GOOGLE_CLOUD_PROJECT=demo-recipebox \
  -e IAP_AUDIENCE=/projects/123/locations/europe-north1/services/recipebox-check \
  recipebox:check
```

Tarkista toisesta terminaalista `curl -i http://127.0.0.1:8080/healthz` (200), `curl -i http://127.0.0.1:8080/` (Reactin HTML) ja `curl -i http://127.0.0.1:8080/api/favorites` (401 ilman IAP-tunnistetta). Health check ei tarkista Firestorea eikä käytä Gemini-kiintiötä.

### Firestore-emulaattori

Käynnistä paikallinen emulaattori esimerkiksi Java 21:llä. JAR-tiedosto ladataan tilapäishakemistoon. Alla on testatun version tarkistussumma.

```bash
curl -fL https://storage.googleapis.com/firebase-preview-drop/emulator/cloud-firestore-emulator-v1.19.8.jar -o /tmp/recipebox-firestore.jar
echo '09d43599ed6151199e8d604dc87fac51218e49e5f3a48519b1ae560bbe5e3382d  /tmp/recipebox-firestore.jar' | sha256sum -c -
java -jar /tmp/recipebox-firestore.jar --host 127.0.0.1 --port 8787
```

Aja toisessa terminaalissa `FIRESTORE_EMULATOR_HOST=127.0.0.1:8787 npm run test:firestore`. Testi vaatii paikallisen emulaattorin ja käyttää projektia `demo-recipebox`. Se tarkistaa kahden käyttäjän kokoelmat, kaksoiskappaleet, tuonnin, poiston ja uuden Firestore-asiakkaan kautta luetut tiedot. Pysäytä emulaattori testin jälkeen. Älä aseta emulaattorimuuttujaa Cloud Runiin.

## 2. Valitse erillinen testikohde

Kohde on RecipeBox (`recipebox-517714`, organisaatio `mrmabe21-org`). Seuraavat tarkistukset lukevat asetuksia. Käytä omaa hyväksyttyä testaajan sähköpostiosoitetta.

```bash
gcloud auth login
export PROJECT_ID="recipebox-517714"
export REGION="europe-north1"
export SERVICE="recipebox-v2"
export TESTER="OMA_GOOGLE_SAHKOPOSTI"
export MODEL="gemini-3.5-flash"
export DB_ID="recipebox"
export RUNTIME_SA="recipebox-run@${PROJECT_ID}.iam.gserviceaccount.com"
export PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')"
export AUDIENCE="/projects/${PROJECT_NUMBER}/locations/${REGION}/services/${SERVICE}"
gcloud projects describe "$PROJECT_ID" --format='yaml(projectId,name,parent)'
gcloud services list --enabled --project "$PROJECT_ID"
gcloud firestore databases list --project "$PROJECT_ID"
gcloud run regions list --project "$PROJECT_ID"
gcloud firestore locations list --project "$PROJECT_ID"
gcloud run services list --project "$PROJECT_ID" --region "$REGION"
```

Jos palvelu tai tietokanta on jo olemassa, tarkista sen käyttötarkoitus, sijainti ja tyyppi ennen jatkamista. Keskeytä, jos kohde tai listauksen tulos jää epäselväksi. Varmista `europe-north1` kummankin palvelun alueluettelosta. Tarkista Vertex AI API:n tila yllä olevasta palveluluettelosta ja mallin saatavuus projektin Model Gardenissa. Google luettelee mallin nimellä [gemini-3.5-flash](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/models/gemini/3-5-flash). Jos malli ei ole projektin käytettävissä, kirjaa projektin tukema Flash-malli ja vaihda sekä paikallinen että julkaistava asetus ennen testausta.

Aja ensin yksikkötestit. Kun paikallinen ADC toimii ja yksi mahdollisesti laskutettava kutsu on hyväksytty, käynnistä sovellus README:n ohjeella. Avaa Ruokaideat, syötä esimerkiksi ”lämmintä”, 30 minuuttia, ”porkkana, pavut, chili”, ”kasvis” ja ”mieto”. Lähetä kerran. Tarkista kolme suomenkielistä perustelua, ainesten käyttö ja mahdollisen reseptilinkin kohde. Kirjaa tulos ilman tunnuksia.

Seuraavat käyttöönoton komennot muuttavat projektia. Suorita ne vasta resurssien, IAM-muutosten ja julkaisun hyväksynnän jälkeen. Ota käyttöön vain puuttuvat palvelut.

```bash
gcloud services enable run.googleapis.com cloudbuild.googleapis.com \
  artifactregistry.googleapis.com firestore.googleapis.com aiplatform.googleapis.com \
  iap.googleapis.com iam.googleapis.com --project "$PROJECT_ID"
gcloud firestore databases list --project "$PROJECT_ID"
```

Käytä olemassa olevaa erillistä Firestore Native -testikantaa, jos sellainen jo on. Luo kanta vain tarvittaessa. Sijaintia ei voi vaihtaa jälkikäteen. Tarkista myös, että valittu Vertex AI -malli toimii projektissa ja sijainnissa `global`.

```bash
gcloud firestore databases create --project "$PROJECT_ID" \
  --database="$DB_ID" --location="$REGION" --type=firestore-native
```

Pidä suorat Firebase-asiakaskirjoitukset ja -luvut estettyinä. Uudessa vain RecipeBoxille tarkoitetussa tietokannassa käytä suljettuja sääntöjä, esimerkiksi `match /{document=**} { allow read, write: if false; }` tietokannan documents-lohkon sisällä. Älä korvaa jaetun kannan sääntöjä. Palvelimen Firestore SDK käyttää IAM-oikeuksia ja ohittaa Firebase-säännöt.

## 3. Palvelutili ja Google-kirjautuminen

Luo ajonaikainen palvelutili kerran. Anna sille testiprojektissa tietokannan luku- ja kirjoitusoikeus sekä Vertex AI:n käyttöoikeus. Älä lataa JSON-avainta. Erillisessä projektissa nämä roolit eivät anna pääsyä muiden sovellusten tuotantotietoihin.

```bash
gcloud iam service-accounts create recipebox-run --project "$PROJECT_ID"
gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:$RUNTIME_SA" --role=roles/datastore.user \
  --condition="title=RecipeBoxDatabase,expression=resource.name == 'projects/$PROJECT_ID/databases/$DB_ID'"
gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:$RUNTIME_SA" --role=roles/aiplatform.user
```

Julkaisijalle tarvitaan lähdekoodista julkaistaessa yleensä `roles/run.sourceDeveloper`, `roles/serviceusage.serviceUsageConsumer` ja ajonaikaiseen palvelutiliin `roles/iam.serviceAccountUser`. Cloud Buildin käyttämä rakennustili tarvitsee `roles/run.builder`. Tarkista rakennustili komennolla `gcloud builds get-default-service-account --project "$PROJECT_ID"`. IAM-sidosten asettaminen ja IAP:n käyttöönotto edellyttävät lisäksi ylläpitäjän oikeuksia. Älä anna rakennus- tai ylläpito-oikeuksia sovelluksen ajonaikaiselle tilille.

Cloud Runin sisäänrakennettu Identity-Aware Proxy (IAP) huolehtii Google-kirjautumisesta. Ota tarvittaessa ensin käyttöön projektin Google Auth Platform ‑suostumusnäyttö ja IAP:n OAuth-asiakas. Organisaation ulkopuoliset tilit voivat vaatia oman OAuth-asiakkaan ja erillisen testikäyttäjäluettelon. Jos IAP ei ole projektissa käytettävissä, keskeytä julkaisu. Sovellus edellyttää allekirjoitettua IAP-tunnistetta.

## 4. Julkaise yksi testipalvelu

Tarkista ennen lähetystä `gcloud meta list-files-for-upload`. Mukana täytyy olla Dockerfile, package-tiedostot, vite.config.js, index.html, src ja server. Tarkista, ettei mukana ole .env-tiedostoja, tietokantaa tai tunnuksia. `.gcloudignore` ja `.dockerignore` rajaavat lähetettäviä tiedostoja. `PORT` tulee automaattisesti Cloud Runilta.

```bash
gcloud run deploy "$SERVICE" --source . --region "$REGION" --project "$PROJECT_ID" \
  --service-account "$RUNTIME_SA" --no-allow-unauthenticated --invoker-iam-check --iap \
  --min-instances=0 --max-instances=1 --concurrency=10 --memory=512Mi --cpu=1 --timeout=60 \
  --set-env-vars "STORAGE_BACKEND=firestore,FIRESTORE_DATABASE=$DB_ID,GOOGLE_CLOUD_PROJECT=$PROJECT_ID,GOOGLE_CLOUD_LOCATION=global,GEMINI_MODEL=$MODEL,IAP_AUDIENCE=$AUDIENCE" \
  --startup-probe 'httpGet.path=/healthz,initialDelaySeconds=0,timeoutSeconds=2,periodSeconds=5,failureThreshold=12'
gcloud run services add-iam-policy-binding "$SERVICE" --region "$REGION" --project "$PROJECT_ID" \
  --member="serviceAccount:service-${PROJECT_NUMBER}@gcp-sa-iap.iam.gserviceaccount.com" --role=roles/run.invoker
gcloud iap web add-iam-policy-binding --project "$PROJECT_ID" --region "$REGION" \
  --resource-type=cloud-run --service="$SERVICE" --member="user:$TESTER" --role=roles/iap.httpsResourceAccessor
gcloud run services describe "$SERVICE" --region "$REGION" --project "$PROJECT_ID" --format='value(status.url)'
```

Anna toiselle testikäyttäjälle sama IAP-rooli vaihtamalla `TESTER` ja toistamalla vain IAP-sidos. Pidä Cloud Runin invoker-oikeus IAP:n palveluagentilla. Tarkista, ettei palvelulle ole annettu `allUsers`- tai `allAuthenticatedUsers`-oikeutta. IAP:n allekirjoitetun otsakkeen yleisön tulee vastata täsmälleen `IAP_AUDIENCE`-arvoa. Projektinumero on numeerinen.

Express tarkistaa jokaisella API-pyynnöllä IAP:n ES256-allekirjoituksen Googlen julkisilla avaimilla, myöntäjän, yleisön, voimassaoloajan ja käyttäjän `sub`-tunnisteen. Pelkkä sähköpostiosoite tai selaimen lähettämä käyttäjätunniste ei riitä. Firestore-polut ovat `recipeboxUsers/{omistajanTiiviste}/favorites/{reseptiId}` ja `recipeboxUsers/{omistajanTiiviste}/imports/{varmuuskopionTiiviste}`. Tilin vaihdon jälkeen päivitä sivu. Avoin välilehti voi näyttää aiemmin ladattuja tietoja, mutta vanhan kokoelman tarkistusarvo ei kelpaa uuden tilin kirjoituksiin.

## 5. Varmenna ulkoinen URL ja pilvitietokanta

1. Avaa komennon palauttama HTTPS-osoite yksityisessä ikkunassa. Ilman oikeuksia käyttäjän on päädyttävä Google-kirjautumiseen tai pääsykieltoon. Ulkoinen health check voi myös ohjautua IAP:lle.
2. Kirjaudu sallitulla tilillä A, avaa `/healthz` ja tarkista 200. Hae Arrabiata, tallenna resepti ja lataa sivu uudelleen. Tarkista Firestore-konsolista uuden suosikkidokumentin nimi ja tunniste. Firestoressa vanhemman asiakirja voi olla tyhjä, vaikka sen alikokoelmassa on tietoja.
3. Avaa sama URL tilillä B toisessa selainprofiilissa. A:n suosikki ei saa näkyä. Lisää sama resepti, poista se B:ltä ja varmista uudelleenlatauksella, että A:n suosikki säilyy. Tarkista myös A:n kokoelma toisella laitteella.
4. Varmista selaimen vanhan varmuuskopion tuonti samalla alkuperällä, jos sellainen on saatavilla. Pidä varmuuskopio, kunnes olet tarkistanut palvelimen tiedot. SQLite-kantaa ei siirretä automaattisesti pilveen.
5. Jos mallikutsu on hyväksytty, tee yksi ruokaideahaku ja tarkista kolme ehdotusta. Kirjaa URL, versio, aika, käyttäjäeristys, Firestore-luku ja -kirjoitus sekä Gemini-tulos erikseen. Pelkkä käynnistynyt kontti ei riitä hyväksyntään.

Jos API palauttaa 401, tarkista IAP:n yleisö, kirjautuminen ja Googlen allekirjoitusavainten saatavuus. Virhe 403 voi tarkoittaa vaihtunutta istuntoa. Virheen 503 yhteydessä tarkista Firestore-kannan nimi, palvelutili ja IAM. Älä kirjaa tunnisteita, evästeitä tai lomakkeen sisältöä lokiin.

## Varmistukset, kulut ja rajat

- SQLite on paikallista kehitystä varten. Pysäytä palvelin ja kopioi `data/recipebox.sqlite3` suojattuun paikkaan tai käytä SQLite-työkalun `.backup`-komentoa. Tarkista palautus erillisellä kopiolla ja `PRAGMA integrity_check` -kyselyllä. Tietokannan palautus ei palauta selaimen istuntoevästettä.
- Firestoressa määritä tarvittaessa ajastettu varmuuskopio ja säilytysaika. Testaa palautus uuteen tietokantaan ja erilliseen testipalveluun vaihtamalla `FIRESTORE_DATABASE`. Varmista käyttöoikeudet ja tuontimerkinnät. Varmistukset, palautukset ja mahdollinen PITR ovat maksullisia.
- Pilvipalvelu voi skaalautua nollaan. Veloitusta voi silti tulla pyynnöistä, Cloud Buildista, kuvien säilytyksestä, lokeista, Firestore-operaatioista ja Vertex AI:sta. Aseta budjettihälytykset ja kiintiöt. Hälytys ei pysäytä laskutusta. Yksi instanssi ja prosessikohtaiset Gemini-rajat (6/min, 2 samanaikaisesti) eivät ole ehdoton kulukatto. Kylmäkäynnistys nollaa laskurit.
- Suosikit luetaan kokonaisena kokoelmana sovellusta avattaessa. Muut laitteet päivittyvät sivua ladattaessa. Yhden tuonnin raja on 400 reseptiä ja 512 kt. Virheellinen tai liian suuri tuonti säilyttää alkuperäisen kopion. Poikkeava kuvaosoite voidaan hylätä.
- Palauta tarvittaessa liikenne aiemmin testattuun revisioon Cloud Runin **Revisions**-näkymässä. Tämä ei palauta tietokantaa. Poista tarpeeton testipalvelu ja vanhat testikuvat vasta tarkistettuasi resurssien nimet. Käsittele tietokannan säilytys erikseen.

Lisätietoa on [Cloud Runin IAP-ohjeessa](https://cloud.google.com/run/docs/securing/identity-aware-proxy-cloud-run), [allekirjoitettujen otsakkeiden ohjeessa](https://cloud.google.com/iap/docs/signed-headers-howto) ja [Firestoren varmuuskopiointiohjeessa](https://cloud.google.com/firestore/docs/backups).
