# V2.1 – julkaisu erilliseen Cloud Run -palveluun

Julkaisukohde on ainoastaan `recipebox-v21`, projekti `recipebox-517714` ja alue `europe-north1`. GitHub-PR tai merge ei yksin julkaise palvelua. Älä käytä V2.0:n ensijulkaisuskriptiä. Älä poista `recipebox-v2`-palvelun IAP-suojausta.

## Ensimmäisen V2.1-julkaisun seuranta

Hyväksytty lähde: `c1723a3414806c946082bbe0474a9aea0616c6d2`. [Main CI](https://github.com/MiroKur/K-ytt-liittym-projekti/actions/runs/49399949461) onnistui toisella yrityksellä. Tekijä käynnisti `scripts/deploy-v21.sh`-skriptin Cloud Shellissä ja vahvisti julkaisun. Validointi ja lähteiden lähetys onnistuivat; Cloud Build `4d2b01bc-42b5-45f3-beb4-0de1b19d9567` aloitti Docker-koonnin. Tekijän tuotantokuvakaappaus vahvistaa uuden [kirjautumissivun](https://recipebox-v21-1010930032595.europe-north1.run.app/) avautuvan ennakoidussa osoitteessa. Revision tunniste ja liikenteen jakauma tarkistetaan alla olevalla gcloud-komennolla; varsinaisten toimintojen tuotantotestit ovat avoinna. Firebase-konsolin kuvien perusteella sähköposti-, Google- ja Anonymous-kirjautuminen sekä App Checkin Fraud Defense (entinen reCAPTCHA Enterprise) -rekisteröinti on määritetty. Runtime-tilin `roles/firebaseauth.viewer` vahvistettiin IAM-tulosteesta. Ennakoitu palvelun verkkotunnus lisättiin Authenticationin sallittuihin verkkotunnuksiin; tarkista todellinen osoite julkaisun valmistuttua myös Fraud Defense -avaimelta. Avaimia tai tunnistetietoja ei sisällytetä raporttiin. Käyttäjäprofiilien luonti ja oikeat pilvitestit on vielä vahvistettava.

## Ennen hyväksyntää

1. Varmista [Firebase-asetukset](AUTHENTICATION.md), [tilit](USER_MANAGEMENT.md), suljetut Firestore-säännöt ja nimetty `recipebox`-kanta (Native, eur3). Tarkista [IAM](SECURITY.md) ja keskeneräiset kustannuspäätökset. Resurssien tai oikeuksien muutos ja julkaisu vaativat erillisen hyväksynnän.
2. Tarkista julkaisutilin Cloud Run -julkaisuoikeudet, oikeus muuttaa invoker-tarkistusta, palvelutilin käyttöoikeus (`iam.serviceAccounts.actAs`), lähdekoonnin oikeudet ja rakennustilin `roles/run.builder`. Käytä erillistä rakennusidentiteettiä. Tarkista organisaation julkisen pääsyn rajoitukset.
3. Suojaa main. Vaadi pull request, katselmointi sekä RecipeBox checks / test ja estä suorat ohitukset. Tarkista että CI sisältää emulaattorit ja kontin. Hyväksy vasta onnistunut mainin push-ajo. Kirjaa mahdollisen edellisen V2.1-revision nimi ja käyttöoikeudet.

## App Check ennen V2.1-julkaisua

1. Selvitä palvelun tuleva HTTPS-isäntänimi ja lisää se Firebase Authenticationin sallittuihin verkkotunnuksiin ja reCAPTCHA Enterprise -avaimelle. Ota hyväksynnän jälkeen käyttöön reCAPTCHA Enterprise API, luo verkkosivuston pisteytysavain ja rekisteröi sama avain Firebase Consolen App Check -kohdassa nykyiselle web-sovellukselle. Arvioi kustannukset ja tietosuoja ensin.
2. Anna julkinen sivustoavain asetuksena `RECAPTCHA_SITE_KEY`. Pidä `ALLOW_GUEST_AI=false`. Tarkista Firestore-säännöt myös nimetyssä tietokannassa. Runtime tarvitsee tietokannan ja Vertex AI:n lisäksi `firebaseauth.users.get`-oikeuden. Tavallinen App Check -allekirjoituksen tarkistus käyttää julkisia avaimia. Sovelluksen käyttäjille ei anneta IAM-rooleja.
3. Tarkista mittareista oikean sovelluksen liikenne, virheellisten tokenien esto ennen varausta ja vahvistusviestit. Arvioi Authenticationin App Check -pakotus erikseen sen saatavuuden mukaan. Sovellus tarkistaa Gemini-reitin itse. Tarkista Firebase Authin IP-kohtaiset luontirajat, sähköpostikiintiöt ja hälytykset. Suora rekisteröinti Firebaseen ei kulje Expressin kautta. App Check -tunniste voi toimia voimassaoloaikansa useasti. Pysyvät päivärajat ja UUID-kuitit rajaavat kustannuksia.
4. Testaa erikseen tilien vaihtaminen, linkitys ja vierailijan tallennus. Varmista ennen mahdollista vierailija-AI:n avaamista, että uusien tunnusten luonti ei kierrä yhteistä rajaa. Tarkista vanhan IAP-palvelun käyttäjäluettelo, sillä sen haut eivät käytä uusia laskureita. Muutokset vanhaan palveluun vaativat erillisen hyväksynnän.

[Web App Check](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider) · [Oman palvelimen tarkistus](https://firebase.google.com/docs/app-check/custom-resource-backend)

## Vaihtoehto A – Cloud Shell

Käytä puhdasta kloonia. Tarkista täysi SHA GitHubista ennen ajoa. Skripti tarkistaa mainin kärjen ja juuri sen testituloksen julkisesta GitHub API:sta, pyytää reCAPTCHA Enterprise -sivustoavaimen sekä Web API -avaimen piilotetulla syötteellä ja vaatii julkaisuvahvistuksen. Tarkistuksen tai API-yhteyden virhe pysäyttää julkaisun. Avainta ei tarvita koontiin.

```bash
git clone https://github.com/MiroKur/K-ytt-liittym-projekti.git recipebox-v21
cd recipebox-v21
read -rp 'Hyväksytty 40-merkkinen main SHA: ' sha
git switch --detach "$sha"
bash scripts/deploy-v21.sh "$sha"
```

[Julkaisuskripti](../scripts/deploy-v21.sh) käyttää Cloud Buildin lähdekoontia. Kontti saa 1 CPU:n, 512 MiB ja 0–1 instanssia. `--no-iap --no-invoker-iam-check` sallii julkisen kirjautumissivun. Express tarkistaa suojatut API-kutsut. Runtime on `recipebox-runtime@recipebox-517714.iam.gserviceaccount.com`.

| Ajonaikainen asetus | Arvo |
| --- | --- |
| AUTH_MODE / STORAGE_BACKEND / FIRESTORE_DATABASE | firebase / firestore / recipebox |
| GOOGLE_CLOUD_PROJECT / GOOGLE_CLOUD_LOCATION | recipebox-517714 / global |
| GEMINI_MODEL / AI_GLOBAL_DAILY_LIMIT | gemini-3.5-flash / 125 |
| FIREBASE_API_KEY | Web-sovelluksen rajattu julkinen avain |
| FIREBASE_AUTH_DOMAIN / FIREBASE_APP_ID | [Web-sovelluksen asetukset](../.env.example) |

Skripti asettaa koko ympäristömuuttujajoukon uudelleen. Tarkista mahdolliset myöhemmät lisäasetukset ennen päivitystä. Älä aseta ADC-tiedostoa, emulaattorimuuttujia tai VITE-salaisuuksia.

## Vaihtoehto B – GitHub ja Cloud Build

Luo vasta hyväksynnän jälkeen Cloud Build → Triggers → Connect repository -toiminnolla yhteys tähän GitHub-repoon. Valitse push-haaraksi täsmälleen `^main$`, asetustiedostoksi [cloudbuild-v21.yaml](../cloudbuild-v21.yaml) ja vaadi hyväksyntä. Lisää triggerin muuttujat `_FIREBASE_API_KEY` ja `_RECAPTCHA_SITE_KEY`. Käytä vain Firebase Web -avainta. Älä kytke rinnalle suoraan julkaisevaa oletustriggeriä.

Rajaa rakennustilin oikeudet tarvittavaan Artifact Registryn kirjoitukseen, lokien kirjoitukseen, V2.1-julkaisuun ja runtime-tilin käyttöön. Varmista olemassa oleva `cloud-run-source-deploy` alueella europe-north1. Triggeri ajaa koonnin ja Node-testit, rakentaa SHA-tunnisteellisen Docker-kuvan ja tarkistaa ennen julkaisua [saman commitin CI-tuloksen](../scripts/release-check.py). Epäonnistuminen voi jättää uuden kuvan rekisteriin. Se ei siirrä liikennettä. Hyväksy vain tarkistettu lähde ja rakennusohje.

## Käyttöönoton hyväksymistesti ja palautus

```bash
gcloud run services describe recipebox-v21 --project=recipebox-517714 --region=europe-north1 --format='yaml(status.url,status.latestReadyRevisionName,status.traffic)'
```

1. Tarkista yksityisessä ikkunassa kirjautumissivu, `/healthz` (200), `/api/me` ja `/api/favorites` (401 ilman tunnistetta). Varmista hyväksymättömän käyttäjän 403.
2. Kirjaudu erillisissä selainprofiileissa owner- ja tester-tileillä. Tarkista roolit ja laskurit. Tallenna eri suosikit, lataa uudelleen ja varmista eristys myös uloskirjautumisen jälkeen.
3. Vasta kuluhyväksynnän jälkeen tee yksi oikea ruokaideahaku. Tarkista kolme vastausta ja molempien laskureiden muutos yhdellä. Testaa jaetun tilin näkyvyys toisella laitteella.
4. Varmista vanhan IAP-palvelun pääsyrajaukset ja uuden palvelun kirjautuminen kurssin näkökulmasta. Jaa testitunnus vasta tämän jälkeen. Älä tallenna salasanoja tai tunnisteita raporttiin.
5. Jos V2.1 ei toimi, ohjaa liikenne vain aiemmin varmennettuun V2.1-revisioon. Ensijulkaisussa aiempaa revisiota ei ole. Rajoita silloin uuden palvelun pääsy hyväksytyllä hallintamuutoksella. Liikenteen palautus ei peru tietokantakirjoituksia eikä palvelutason pääsyasetuksia.

```bash
read -rp 'Edellinen varmennettu V2.1-revisio: ' revision
gcloud run services update-traffic recipebox-v21 --project=recipebox-517714 --region=europe-north1 --to-revisions="$revision=100"
```

[Cloud Runin julkaisuvalinnat](https://cloud.google.com/sdk/gcloud/reference/run/deploy) · [Cloud Build -triggerit](https://cloud.google.com/build/docs/automating-builds/create-manage-triggers)

---

**V2.0:n historialliset julkaisutiedot ja IAP-ohje**

# RecipeBox V2 Cloud Runissa

## Julkaisu 14.12.2026

Tekijän ilmoittamien julkaisutietojen mukaan liikenne siirrettiin revisioon `recipebox-v2-00001-rz5`. [Palvelu](https://recipebox-v2-1010930032595.europe-north1.run.app/) ohjasi Google-kirjautumiseen. Tekijä vahvisti sovelluksen avautuneen henkilökohtaisella tilillä. Alla on julkaisun kokoonpano. Sen nykytilaa ei luettu pilvikonsolista.

| Asetus | Arvo |
| --- | --- |
| Projekti / palvelu / alue | `recipebox-517714` / `recipebox-v2` / `europe-north1` |
| Firestore | `recipebox` · `FIRESTORE_NATIVE` · `eur3` |
| Vertex AI | `global` · `gemini-3.5-flash` |
| Rakennus | Cloud Build, [Dockerfile](../Dockerfile), Artifact Registry `cloud-run-source-deploy` |
| Resurssit | 0–1 instanssia, 1 CPU, 512 MiB |
| Palvelutili | `recipebox-runtime@recipebox-517714.iam.gserviceaccount.com` |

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
  -e AUTH_MODE=iap -e GOOGLE_CLOUD_PROJECT=demo-recipebox \
  -e IAP_AUDIENCE=/projects/123/locations/europe-north1/services/recipebox-check \
  recipebox:check
```

Tarkista toisesta terminaalista `curl -i http://127.0.0.1:8080/healthz` (200), `curl -i http://127.0.0.1:8080/` (Reactin HTML) ja `curl -i http://127.0.0.1:8080/api/favorites` (401 ilman IAP-tunnistetta). Health check ei tarkista Firestorea eikä käytä Gemini-kiintiötä.

### Firestore-emulaattori

Käynnistä paikallinen emulaattori esimerkiksi Java 21:llä. JAR-tiedosto ladataan tilapäishakemistoon. Alla on testatun version tarkistussumma.

```bash
curl -fL https://storage.googleapis.com/firebase-preview-drop/emulator/cloud-firestore-emulator-v1.19.8.jar -o /tmp/recipebox-firestore.jar
echo '9d43599ed6151199e8d604dc87fac51218e49e5f3a48519b1ae560bbe5e3382d  /tmp/recipebox-firestore.jar' | sha256sum -c -
java -jar /tmp/recipebox-firestore.jar --host 127.0.0.1 --port 8787
```

Aja toisessa terminaalissa `FIRESTORE_EMULATOR_HOST=127.0.0.1:8787 npm run test:firestore`. Testi vaatii paikallisen emulaattorin ja käyttää projektia `demo-recipebox`. Se tarkistaa kahden käyttäjän kokoelmat, kaksoiskappaleet, tuonnin, poiston ja uuden Firestore-asiakkaan kautta luetut tiedot. Pysäytä emulaattori testin jälkeen. Älä aseta emulaattorimuuttujaa Cloud Runiin.

## 2. Tarkista olemassa oleva palvelu

Aja lukukomennot valtuutetulla tilillä Cloud Shellissä. Älä julkaise tilitietoja tai komentojen raakaa tulostetta.

```bash
bash docs/cloud-shell.sh check
bash docs/cloud-shell.sh url
gcloud run services describe recipebox-v2 --region=europe-north1 --project=recipebox-517714 --format='yaml(status.latestReadyRevisionName,status.traffic)'
gcloud run revisions describe recipebox-v2-00001-rz5 --region=europe-north1 --project=recipebox-517714 --format='value(status.imageDigest)'
```

[Alkuperäinen skripti](cloud-shell.sh) on ensijulkaisua varten. Sen `deploy` pysähtyy olemassa olevaan palveluun. Vaiheet `enable`, `deploy` ja `access` muuttavat pilveä. Älä aja niitä ylläpitotarkistuksessa tai perusta resursseja uudelleen.

## 3. Tunnistautuminen

Google-Managed OAuth esti aluksi henkilökohtaisen tilin pääsyn. Projektin käyttäjäyleisöksi asetettiin External, julkaisutilaksi Testing ja oman OAuth-asiakkaan määritys aloitettiin. Tekijä vahvisti kirjautumisen korjausten jälkeen. Lopullisen asiakaskokoonpanon yksityiskohtia ei tarkistettu erikseen.

Tarkista [roolit ja Firestore-säännöt](SECURITY.md). IAP-yleisön muoto on `/projects/PROJEKTINUMERO/locations/europe-north1/services/recipebox-v2`. Käytä numeerista projektinumeroa. Tarkista myös tehokkaat oikeudet, sillä projektin suorista sidoksista eivät näy kaikki perityt oikeudet.

## 4. Jäljitettävyys ja seuraava päivitys

Vertaa revision kuvan tiivistettä Cloud Buildin tulokseen ja tarkista rakennuksen lähdeversio. Lähdehakemistosta tehty julkaisu voi sisältää paikallisia muutoksia. Tallenna seuraavasta hyväksytystä päivityksestä Git SHA, rakennuksen tunnus, kuvan tiiviste, revisio ja liikenneosuus. Suunnittele palautus ennen liikenteen vaihtamista.

## 5. Varmenna ulkoinen URL ja pilvitietokanta

1. Avaa url-komennon palauttama HTTPS-osoite yksityisessä ikkunassa. Ilman oikeuksia käyttäjän on päädyttävä Google-kirjautumiseen tai pääsykieltoon. Ulkoinen health check voi myös ohjautua IAP:lle.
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
- Palauta tarvittaessa liikenne aiemmin testattuun revisioon Cloud Runin **Revisions**-näkymässä. Tämä ei palauta tietokantaa. Resurssien poistaminen vaatii erillisen päätöksen. Käsittele tietokannan säilytys erikseen.

Lisätietoa on [Cloud Runin IAP-ohjeessa](https://cloud.google.com/run/docs/securing/identity-aware-proxy-cloud-run), [allekirjoitettujen otsakkeiden ohjeessa](https://cloud.google.com/iap/docs/signed-headers-howto) ja [Firestoren varmuuskopiointiohjeessa](https://cloud.google.com/firestore/docs/backups).

**Ennen 29.12.2026** tarkista kokeilujakson päättymispäivä, hyvitykset, laskutustilin tila ja toteutuneet kustannukset. Päätä käytön jatkamisesta ja tietojen säilyttämisestä erikseen. Laskutukseen ei tehty muutoksia.
