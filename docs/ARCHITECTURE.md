# RecipeBoxin arkkitehtuuri

Reseptien selaus, ruokaideat ja suosikit ovat kolme erillistä tiedonkulkua. Siksi mallipalvelun käyttökatko ei estä tavallista hakua. Pilvessä IAP suojaa myös sivun avaamisen.

```mermaid
flowchart TD
  UI["React selaimessa"] -->|Nimihaku ja tiedot| DB["TheMealDB"]
  UI -->|Paikallinen API| E["Express"]
  UI -->|Pilven API| I["Google IAP"]
  I -->|Allekirjoitettu pyyntö| E
  E -->|Ruokatoive| G["Vertex AI ja Gemini"]
  E -->|Idean nimihaku| DB
  E -->|Suosikit| S{"Tallennustila"}
  S -->|Paikallinen| L["SQLite"]
  S -->|Pilvi| F["Firestore"]
```

## Mitä tapahtuu, kun käyttäjä avaa reseptin?

1. [Reactin reititin](../src/main.jsx) erottaa polut `#/`, `#/recipe/:id`, `#/favorites` ja `#/recommendations`. Hash-osaa ei lähetetä palvelimelle. Sivun vaihtuessa kohdistus siirtyy pääsisältöön.
2. [Home](../src/pages/Home.jsx) käsittelee haun. [useResource](../src/hooks/useResource.js) peruu edellisen pyynnön ja sivuuttaa vanhan tuloksen. [TheMealDB-palvelu](../src/services/mealdb.js) muuttaa eri vastausmuodot korteiksi.
3. [RecipeDetails](../src/pages/RecipeDetails.jsx) hakee tarkat tiedot tunnisteella. Kortissa säilyy tieto lähtönäkymästä. Suosikkeihin tallennettu kortti ei ole offline-kopio.
4. [useFavorites](../src/hooks/useFavorites.js) välittää muutokset palvelimelle. [Suosikkireititin](../server/favorites.js) tarkistaa omistajan ja syötteen ennen [tallennusta](../server/storage.js).

## Tilan elinkaari

| Tieto | Sijainti | Mitä päivityksessä tapahtuu? |
| --- | --- | --- |
| Haku ja kategoria | Osoitteen hakuehdot | Näkymä voidaan rakentaa uudelleen. |
| Ruokatoive ja ideat | Reactin muisti | Tyhjenevät. Reittien välillä ne säilyvät. |
| Vanha suosikkikopio | Saman alkuperän localStorage | Säilyy erilliseen poistoon asti. |
| Paikalliset kortit | SQLite, avainpari omistaja ja resepti | Sama selainistunto löytää ne palvelimen uudelleenkäynnistyksen jälkeen. |
| Pilvikortit | Firestoren käyttäjäkohtaiset alikokoelmat | Palvelin lukee ne varmennetun käyttäjän perusteella. |

SQLite käyttää transaktiota ja Firestore omaa tapahtumaansa. Tuontikuitti tallennetaan samassa tapahtumassa korttien kanssa. Saman varmuuskopion uusintatuonti ei palauta jo poistettua suosikkia.

## Ruokaidean ja reseptin ero

[Gemini-moduuli](../server/gemini.js) muodostaa pyynnön ja validoi kolme ehdotusta. [Express](../server/app.js) etsii niille osumat rinnakkain. Malli tuottaa hakutekstin, TheMealDB reseptitunnisteen. Osuma voi erota toivotusta valmistusajasta ja aineksista. [API-sopimus](API.md) kuvaa myös tilanteen, jossa vain yksi haku epäonnistuu.

Kehityksessä Vite välittää API-pyynnöt Expressille. Tuotannossa [palvelimen käynnistys](../server/index.js) liittää koonnin ja rajapinnan samaan prosessiin. [Dockerfile](../Dockerfile) siirtää ajokuvaan myös palvelimen käyttämän yhteisen TheMealDB-moduulin.
