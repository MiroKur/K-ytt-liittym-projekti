# RecipeBox

SAMK käyttöliittymäprojekti kurssin repo. Tekijä: Miro Kuronen. Yksilöprojekti, palautuspäivä 14.12.2026.

RecipeBox on suomenkielinen, responsiivinen ruokareseptisovellus. Voit hakea reseptejä, selata kategorioita, tallentaa suosikkeja ja pyytää Geminiltä ruokaideoita. Reseptisisältö tulee TheMealDB:stä englanniksi. Nimihaku käyttää englanninkielisiä reseptinimiä.

## Esittely 14.12.2026

Paikallinen tuotantokoonti testattiin Chromiumissa oikealla Arrabiata-haulla. SQLite-suosikki säilyi palvelimen uudelleenkäynnistyksessä ja poistaminen onnistui. Cloud Runin osoite, IAP-kirjautuminen, pilvitallennus ja oikea Gemini-kutsu odottavat varmennusta.

Käynnistä varaversio projektin juuressa Node 24:llä. Avaa http://localhost:3001 samalla selainprofiililla. Käynnistys ohittaa paikallisen .env-tiedoston. Ruokaideat edellyttää erikseen Vertex AI -asetuksia.

```bash
npm ci
npm run build
node server/index.js
```

### Cloud Shell olemassa oleville resursseille

Cloud Run käyttää olemassa olevaa palvelutiliä `recipebox-runtime@recipebox-517714.iam.gserviceaccount.com`. Julkaisijalla pitää olla siihen `iam.serviceAccounts.actAs`-oikeus.

Käytä [Cloud Shell -komentotiedostoa](docs/cloud-shell.sh) puhtaassa kloonissa. Suorita vaiheet yksitellen. Tarkista ensin aktiivinen tili, Firestore Native -kannan sijainti, palvelutilin roolit ja mahdollinen aiempi palvelu. Projektin IAM-listasta puuttuvat esimerkiksi ryhmän kautta perityt oikeudet. Tarkista myös Cloud Buildin rakennustilin `roles/run.builder`. [Tarkemmat oikeudet ja testaus](docs/DEPLOYMENT.md).

```bash
bash docs/cloud-shell.sh check
bash docs/cloud-shell.sh enable
bash docs/cloud-shell.sh deploy
bash docs/cloud-shell.sh access
bash docs/cloud-shell.sh url
```

Hyväksy muutokset kirjoittamalla KYLLÄ vain tarkistettuasi kohteen ja kustannukset. Julkaisu käyttää Dockerfilea ja ottaa IAP:n käyttöön. Jos palvelu on jo olemassa, julkaisu keskeytyy. Käytä organisaation omaa tiliä. Ulkopuolinen tili voi vaatia erillisen OAuth-asiakkaan. Tarkista HTTPS-osoitteessa kirjautuminen, /healthz, suosikin säilyminen uudessa istunnossa ja yhdellä hyväksytyllä Ruokaideat-haulla kolme perusteltua ideaa.

## Ominaisuudet

- Nimihaku ja kategoriavalinta ovat vaihtoehtoisia: uusi haku poistaa kategoriavalinnan ja kategorian valinta tyhjentää haun.
- Reseptin kuva, nimi, ainesosat, määrät ja valmistusohje. Tarkat tiedot haetaan avattaessa myös kategoriatuloksista.
- Suosikkien lisäys, poisto ja kertaluonteinen tuonti selaimesta. Paikallinen palvelin käyttää SQLitea ja Cloud Run Firestorea.
- Lataus-, tyhjä- ja virhetilat sekä uudelleenyritys. Vanha verkkovastaus ei korvaa uutta hakua.
- Suomenkielinen navigaatio, näppäimistökäyttö, näkyvät kohdistukset ja suosikkien saavutettava tilailmoitus.
- **Ruokaideat** avaa näkymän ”Mitä minun tekee mieli?”. Kirjoita ruokatoive ja halutessasi valmistusaika, ainesosat, ruokavalio sekä lisätoive. Saat kolme perusteltua ideaa. Avaa löytynyt TheMealDB-resepti sen nimellä ja palaa ehdotuksiin ilman uutta Gemini-kutsua.

Ehdotukset ja lomake säilyvät Reactin muistissa sivun päivitykseen saakka. Tarkista reseptin ainesosat ja sopivuus itse, etenkin jos sinulla on allergioita. Vastaava TheMealDB-resepti voi erota ehdotuksesta.

## Asennus ja käynnistys

Tarvitset Node.js 22.13+ (suositus Node 24 LTS) ja npm:n. Kaikki komennot ajetaan projektin juuresta.

```bash
git clone https://github.com/MiroKur/K-ytt-liittym-projekti.git
cd K-ytt-liittym-projekti
git switch feature/persistent-favorites-cloud-run
npm ci
```

Käynnistä ensimmäisessä terminaalissa `npm run server` ja toisessa `npm run dev`. Avaa http://localhost:5173. Express kuuntelee oletuksena porttia 3001 ja Vite välittää /api-pyynnöt sille. Käytä paikallista kehityspalvelinta vain omalla koneella. SQLite toimii ilman Google-tunnuksia ja .env-tiedostoa. Haku ja kategoriat toimivat myös palvelimen ollessa pois käytöstä.

Testaa yhden palvelun tuotantoversio ajamalla `npm run build` ja `npm run server`, avaa sitten http://localhost:3001. Jos muutat `PORT`-asetusta kehitystilassa, muuta myös Viten välityskohde. [Cloud Run, Google-kirjautuminen, IAM, varmistukset ja kustannukset](docs/DEPLOYMENT.md).

### Gemini ja Vertex AI

Ruokaideat ilmoittaa puuttuvasta Gemini-määrityksestä. Ota ominaisuus käyttöön seuraavasti.

1. Käytä RecipeBox-projektia `recipebox-517714` organisaatiossa `mrmabe21-org`. Tarkista Vertex AI API, laskutus ja tilin oikeudet projektissa.
2. Kopioi [.env.example](.env.example) nimelle `.env`. Palvelimen asetukset ovat `GOOGLE_CLOUD_PROJECT=recipebox-517714`, `GOOGLE_CLOUD_LOCATION=global` ja `GEMINI_MODEL=gemini-3.5-flash`. Paikallinen tallennus käyttää SQLitea.
3. Kirjaudu paikallisesti ja kohdista ADC:n kiintiöprojekti RecipeBoxiin.

```bash
gcloud auth application-default login
gcloud auth application-default set-quota-project recipebox-517714
```

Tarkista mallin käyttöoikeus ennen ensimmäistä hyväksyttyä mallikutsua. Yksityisen testipalvelun nimi on `recipebox-v2` ja suunniteltu Firestore Native -kanta on `recipebox`. [Projektin tarkistukset ja julkaisuohje](docs/DEPLOYMENT.md).

Käynnistä Express uudelleen asetusten muuttamisen jälkeen ja avaa http://localhost:5173/#/recommendations.

Palvelin käyttää `@google/genai`-kirjastoa ja ADC-tunnuksia. Säilytä tunnukset selaimen ja versionhallinnan ulkopuolella. Älä käytä Google-asetuksissa `VITE_`-etuliitettä. Lomakkeen lähetys välittää toiveet Vertex AI:lle ja voi aiheuttaa kustannuksia. TheMealDB saa hakusanaksi mallin ehdottaman englanninkielisen ruokalajin nimen.

### Ruokaideoiden rajapinta

`GET /api/recommendations/status` kertoo, onko projektitunnus määritetty. Se ei tee mallikutsua eikä tarkista ADC-oikeuksia. `POST /api/recommendations` ottaa vastaan JSON-objektin.

```json
{
  "craving": "Tulista kasvisruokaa",
  "minutes": 30,
  "ingredients": "chili, tomaatti ja valkosipuli",
  "diet": "kasvis",
  "wishes": "Kaikki yhdellä pannulla"
}
```

Vain `craving` on pakollinen (1–120 merkkiä). Aikaraja on 1–240 kokonaisminuuttia. Ainesosien enimmäispituus on 400, ruokavalion 80 ja lisätoiveen 300 merkkiä. Pyynnön koko on enintään 8 kt. Paikallinen palvelin hyväksyy yhteensä kuusi mallikutsua liukuvan minuutin aikana ja kaksi samanaikaisesti. Rajat ovat prosessikohtaisia. Gemini-kutsun aikaraja on 25 sekuntia ja rinnakkaisten reseptihakujen 5 sekuntia.

Palvelin validoi mallin JSON-vastauksen ja palauttaa kolme ehdotusta taulukossa `recommendations`. Jokaisessa on `title`, `reason` ja `recipe`. Linkin tunniste ja nimi tulevat TheMealDB:n nimihaun osumasta. Ilman osumaa `recipe` on `null`. Haun häiriössä mukana on lisäksi `lookupFailed: true`. Nimivertailu ei takaa ruokavalion sopivuutta. Virhevastaus sisältää suomenkielisen `error`-kentän.

## Rakenne

```text
src/
  components/    Navigaatio, haku, kategoriat, kortit, kuvat ja tilaviestit
  pages/         Home, Recommendations, RecipeDetails ja Favorites
  services/      TheMealDB-kutsut ja vastausten normalisointi
  hooks/         Suosikit ja peruttavat verkkopyynnöt
  styles/        Responsiivinen CSS
  main.jsx       React-juuri ja reititys
server/          Express, Google IAP, SQLite, Firestore, Gemini ja reseptien tarkistus
tests/           Node-testit ja Playwright-käyttäjäpolut
docs/            Alkuperäinen projektisuunnitelma ja toteutuksen seuranta
```

## API ja tallennus

Palvelumoduuli `src/services/mealdb.js` käyttää virallisia V1-päätepisteitä `search.php?s=`, `categories.php`, `filter.php?c=` ja `lookup.php?i=`. Julkinen kehitys-/opetusavain `1` ei ole salaisuus. TheMealDB-kutsuihin ei tarvita `.env`-tiedostoa. Salaisia avaimia ei tule koskaan lisätä selaimeen päätyvään koodiin.

API:n ehdot ja jatkojulkaisun tarkistus: [docs/API.md](docs/API.md). Datalähde näytetään myös käyttöliittymän alatunnisteessa. Hakua ei lähetetä jokaisella näppäinpainalluksella.

### Suosikit

`STORAGE_BACKEND=sqlite` luo automaattisesti tiedoston `data/recipebox.sqlite3`. Satunnainen HttpOnly-eväste antaa pääsyn paikalliseen kokoelmaan vuoden ajan. Evästeen poistaminen tai vanheneminen katkaisee pääsyn. Käytä samaa selainprofiilia ja samaa isäntänimeä. Firestore-tilassa Google IAP tunnistaa käyttäjän jokaisella API-pyynnöllä, joten sama tili voi käyttää kokoelmaansa eri laitteilla. Paikallinen SQLite ja Firestore ovat eri kokoelmia.

Avaa **Suosikit** alkuperäisessä selaimessa ja samassa osoitteessa (protokolla, isäntänimi ja portti). Jos avaimesta `recipebox.favorites.v1` löytyy aiempi kokoelma, valitse **Tuo suosikit**. Tuonti ei korvaa saman tunnisteen reseptiä eikä poista selaintietoja. Tuonnin jälkeen voit erikseen valita **Poista varmuuskopio** ja **Vahvista poisto**. Muuttunutta varmuuskopiota ei poisteta. Uusi Cloud Run -osoite ei voi lukea localhostin tai toisen verkkotunnuksen selaintietoja.

| Reitti | Toiminta |
| --- | --- |
| `GET /api/favorites` | Palauttaa istunnon kokoelman, omistajan tarkistusarvon ja valinnaisen `?backup=<sha256>`-tuonnin tilan. |
| `POST /api/favorites` | Tallentaa yhden kortin, esimerkiksi `{"id":"52771","name":"Spicy Arrabiata Penne","image":""}`. |
| `DELETE /api/favorites/:id` | Poistaa vain nykyisen käyttäjän kortin. |
| `POST /api/favorites/import` | Tuo yhden varmuuskopion kentistä `items` ja `digest` yhdessä tietokantatapahtumassa. |
| `GET /healthz` | Tarkistaa palvelimen käynnissäolon ilman tietokanta- tai mallikutsua. |

Kirjoituspyynnöt käyttävät saman istunnon GET-vastauksen `owner`-arvoa otsakkeessa `X-RecipeBox-Owner`. Palvelin johtaa omistajan aina itse tunnistetusta istunnosta. Väärä tarkistusarvo palauttaa 403. POST käyttää JSON-sisältöä. Yksittäisen reseptin tunnus on 1–16 numeroa, nimi enintään 300 merkkiä ja kuva tyhjä tai TheMealDB:n HTTPS-kuvaosoite.

## Testit

```bash
npx playwright install chromium firefox
npm test
npm run test:unit
# Tarvittaessa Linuxissa järjestelmäriippuvuudet:
npx playwright install-deps chromium firefox
# Vuorovaikutteinen testinäkymä:
npm run test:ui
```

Node-testit käynnistävät rajapinnan tilapäiseen porttiin. Playwright käynnistää Viten ja Expressin eristetyllä muistinvaraisella SQLite-kannalla portissa 5174. Testit kattavat myös käyttöoikeudet, palvelimen uudelleenkäynnistyksen ja varmuuskopion tuonnin. Firestore-emulaattorin erillinen testi on kuvattu [julkaisuohjeessa](docs/DEPLOYMENT.md). Testit käyttävät vakioituja vastauksia, joten Google-tunnuksia tai maksullisia mallikutsuja ei tarvita. Uudet testit kattavat syöterajat, tilakyselyn, mallivastauksen, virhetilat, kutsurajat, reseptien yhdistämisen ja näkymän mobiilikäytön. Ne kattavat pääpolun, tallennuksen, virhetilanteet, nopeat haut, näppäimistöhaun ja 390/768/1440 px näkymät. Oikea API on tarkistettava lisäksi erikseen. Aiemman MVP:n tulokset ja rajaukset löytyvät raportista [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md).

## Projektin linkit ja kurssitehtävät

- [GitHub](https://github.com/MiroKur/K-ytt-liittym-projekti)
- [Jira RK](https://insinoori-opinnot-24-28.atlassian.net/jira/core/projects/RK/list?jql=project%20%3D%20RK%20ORDER%20BY%20cf%5B10019%5D%20ASC)
- [Projektisuunnitelma](docs/RecipeBox_projektisuunnitelma.docx)
- [Figma Make -prototyypin linkki](https://www.figma.com/make/DYdPyw4kCFPkyzAEHriuSk/RecipeBox-Recipe-App-Prototype?t=PGpCr3oyDaXLCeTV-1). Linkki on saatu, mutta prototyyppiä ei voitu avata tarkastuksessa; sisältöä ja vastaavuutta ei ole varmennettu.
- Demo ja esittelyvideo: ei vielä julkaistu.

Uusin toimeksianto valitsee tehtävienhallintaan Jiran; alkuperäisen Word-suunnitelman Todoist/GitHub Projects -ehdotusta ei muutettu alkuperäistiedostossa. [Jiraan siirrettävät tehtävät](docs/JIRA.md). Moodle-palautuksia ei ole tehty tämän toteutuksen yhteydessä.

## Visuaalinen linja

Käyttöliittymän tausta on `#F8FAF7`, pääväri metsänvihreä `#276749`, teksti `#1F2937` ja kortit valkoisia. Ulkoasu on moderni ja minimalistinen, kulmat pyöristettyjä. Yhteiset värit on määritelty CSS-muuttujiin tiedostossa `src/styles/main.css`.

Toteutus perustuu annettuun tyyliohjeeseen. Figma-linkki on saatu, mutta prototyypin asettelua, typografiaa, komponentteja tai mobiilinäkymiä ei ole voitu verrata toteutukseen.
