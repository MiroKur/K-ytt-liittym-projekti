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
  -e GOOGLE_CLOUD_PROJECT=demo-recipebox \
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
