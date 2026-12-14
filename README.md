# RecipeBox

SAMK käyttöliittymäprojekti kurssin repo. Tekijä: Miro Kuronen. Yksilöprojekti, palautuspäivä 14.12.2026.

RecipeBox on suomenkielinen, responsiivinen ruokareseptisovellus. Voit hakea reseptejä, selata kategorioita, tallentaa suosikkeja ja pyytää Geminiltä ruokaideoita. Reseptisisältö tulee TheMealDB:stä englanniksi. Nimihaku käyttää englanninkielisiä reseptinimiä.

## Ominaisuudet

- Nimihaku ja kategoriavalinta ovat vaihtoehtoisia: uusi haku poistaa kategoriavalinnan ja kategorian valinta tyhjentää haun.
- Reseptin kuva, nimi, ainesosat, määrät ja valmistusohje. Tarkat tiedot haetaan avattaessa myös kategoriatuloksista.
- Suosikkien lisäys, poisto ja pysyvyys samalla selaimella. Tallennusvirhe ei estä käyttöä.
- Lataus-, tyhjä- ja virhetilat sekä uudelleenyritys. Vanha verkkovastaus ei korvaa uutta hakua.
- Suomenkielinen navigaatio, näppäimistökäyttö, näkyvät kohdistukset ja suosikkien saavutettava tilailmoitus.
- **Ruokaideat** avaa näkymän ”Mitä minun tekee mieli?”. Kirjoita ruokatoive ja halutessasi valmistusaika, ainesosat, ruokavalio sekä lisätoive. Saat kolme perusteltua ideaa. Avaa löytynyt TheMealDB-resepti sen nimellä ja palaa ehdotuksiin ilman uutta Gemini-kutsua.

Ehdotukset ja lomake säilyvät Reactin muistissa sivun päivitykseen saakka. Tarkista reseptin ainesosat ja sopivuus itse, etenkin jos sinulla on allergioita. Vastaava TheMealDB-resepti voi erota ehdotuksesta.

## Asennus ja käynnistys

Tarvitset Node.js 22.12+ (suositus Node 24 LTS) ja npm:n. Kaikki komennot ajetaan projektin juuresta.

```bash
git clone https://github.com/MiroKur/K-ytt-liittym-projekti.git
cd K-ytt-liittym-projekti
git switch feature/gemini-recommendations
npm ci
```

### Gemini ja Vertex AI

Tavallinen reseptihaku, kategoriat ja suosikit toimivat komennolla `npm run dev` myös ilman palvelinta tai Google-tunnuksia. Ruokaideat ilmoittaa puuttuvasta palvelusta tai määrityksestä.

1. Valitse Google Cloud -projekti, jossa Vertex AI API ja laskutus ovat käytössä. Tilillä on oltava oikeus mallin käyttöön (esimerkiksi Vertex AI User) sekä kiintiöprojektin käyttöön.
2. Kopioi [.env.example](.env.example) nimelle `.env` ja täytä `GOOGLE_CLOUD_PROJECT` projektitunnuksella. Tarkista, että malli on saatavilla valitussa sijainnissa. `GOOGLE_CLOUD_LOCATION` on oletuksena `global` ja `GEMINI_MODEL` on `gemini-3.5-flash`.
3. Kirjaudu Google Cloud CLI:llä Application Default Credentials -mallin mukaisesti. Korvaa alla oleva `OMA_PROJEKTITUNNUS` samalla projektitunnuksella kuin .env-tiedostossa.

```bash
gcloud auth application-default login
gcloud auth application-default set-quota-project OMA_PROJEKTITUNNUS
```

Käynnistä Express ensimmäisessä terminaalissa komennolla `npm run server` ja Vite toisessa komennolla `npm run dev`. Avaa Viten näyttämä osoite, yleensä http://localhost:5173/#/recommendations. Käynnistä Express uudelleen asetusten muuttamisen jälkeen. Vite välittää paikalliset ruokaideapyynnöt osoitteeseen `http://127.0.0.1:3001`. Sama välitys toimii paikallisesti myös komennoilla `npm run build` ja `npm run preview`. Pelkkä `dist/` ei sisällä palvelinta.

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
server/          Express-rajapinta, Gemini ja TheMealDB-osumien tarkistus
tests/           Node-testit ja Playwright-käyttäjäpolut
docs/            Alkuperäinen projektisuunnitelma ja toteutuksen seuranta
```

## API ja tallennus

Palvelumoduuli `src/services/mealdb.js` käyttää virallisia V1-päätepisteitä `search.php?s=`, `categories.php`, `filter.php?c=` ja `lookup.php?i=`. Julkinen kehitys-/opetusavain `1` ei ole salaisuus. TheMealDB-kutsuihin ei tarvita `.env`-tiedostoa. Salaisia avaimia ei tule koskaan lisätä selaimeen päätyvään koodiin.

API:n ehdot ja jatkojulkaisun tarkistus: [docs/API.md](docs/API.md). Datalähde näytetään myös käyttöliittymän alatunnisteessa. Hakua ei lähetetä jokaisella näppäinpainalluksella.

Suosikit tallennetaan avaimeen `recipebox.favorites.v1` (ID, nimi ja kuvan URL). Ne ovat selain-, sivusto- ja laitekohtaisia eivätkä synkronoidu. Selaimen tietojen tyhjennys voi poistaa ne. Reseptien tarkat tiedot vaativat verkkoyhteyden. Viallisen sisällön lukeminen käsitellään turvallisesti; estetty kirjoitus säilyttää muutoksen muistissa vain käyttökerran ajan ja näyttää varoituksen. Usean välilehden samanaikaista muokkausta ei synkronoida.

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

Node-testit käynnistävät rajapinnan tilapäiseen porttiin. Playwright käynnistää Viten. Testit käyttävät vakioituja vastauksia, joten Google-tunnuksia tai maksullisia mallikutsuja ei tarvita. Uudet testit kattavat syöterajat, tilakyselyn, mallivastauksen, virhetilat, kutsurajat, reseptien yhdistämisen ja näkymän mobiilikäytön. Ne kattavat pääpolun, tallennuksen, virhetilanteet, nopeat haut, näppäimistöhaun ja 390/768/1440 px näkymät. Oikea API on tarkistettava lisäksi erikseen. Aiemman MVP:n tulokset ja rajaukset löytyvät raportista [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md).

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
