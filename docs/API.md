# V2.1 – Firebase-reitit

| Pyyntö | Vastaus |
| --- | --- |
| `GET /api/config` | Julkinen tunnistustapa ja Firebase-tilassa Web SDK:n rajattu konfiguraatio. |
| `POST /api/deletion-request` | Firebase-istunnon oma poistopyyntö, 202. |
| `GET /api/me` | Suojattu Firebase-tilassa. Kentät `day`, `role`, `limit`, `personalRemaining`, `sharedRemaining`, `enabled` ja käytettävissä oleva `remaining`. |
| `POST /api/recommendations` | Vaatii Firebase-tilassa App Check -tunnisteen otsakkeessa `X-Firebase-AppCheck` (virhe 412) sekä `Idempotency-Key`-otsakkeen, arvona UUID. Sama kuitti tuottaa 409 ja päivä- tai prosessiraja 429. |

Käytä `Authorization: Bearer <ID-token>` kaikissa suojatuissa pyynnöissä, myös tilakyselyssä. 401 tarkoittaa puuttuvaa, virheellistä tai peruutettua istuntoa. 403 voi tarkoittaa myös puuttuvaa hyväksyntää, käytöstä poistettua tiliä tai vanhaa omistajatarkistusta. Suosikkien `owner` on tarkistusarvo. Se ei korvaa kirjautumista. `google`-kenttä erottaa pilveen tunnistetun käyttäjän paikallisesta evästeistunnosta.

# Rajapinnat

## Express

Kaikki `/api`-vastaukset käyttävät asetusta `Cache-Control: no-store`. Käytä samaa alkuperää ja JSON-pyynnöissä otsaketta `Content-Type: application/json`. [Istunnon tarkistus](SECURITY.md) edeltää reittien käsittelyä.

| Reitti | Toiminta |
| --- | --- |
| `GET /api/favorites` | Palauttaa istunnon kokoelman, omistajan tarkistusarvon ja valinnaisen `?backup=<sha256>`-tuonnin tilan. |
| `POST /api/favorites` | Tallentaa yhden kortin, esimerkiksi `{"id":"52771","name":"Spicy Arrabiata Penne","image":""}`. |
| `DELETE /api/favorites/:id` | Poistaa vain nykyisen käyttäjän kortin. |
| `POST /api/favorites/import` | Tuo yhden varmuuskopion kentistä `items` ja `digest` yhdessä tietokantatapahtumassa. |
| `GET /healthz` | Tarkistaa palvelimen käynnissäolon ilman tietokanta- tai mallikutsua. |

Kirjoituspyynnöt käyttävät saman istunnon GET-vastauksen `owner`-arvoa otsakkeessa `X-RecipeBox-Owner`. Palvelin johtaa omistajan aina itse tunnistetusta istunnosta. Väärä tarkistusarvo palauttaa 403. POST käyttää JSON-sisältöä. Yksittäisen reseptin tunnus on 1–16 numeroa, nimi enintään 300 merkkiä ja kuva tyhjä tai TheMealDB:n HTTPS-kuvaosoite.

GET palauttaa kentät `owner`, `google`, `items` ja `imported`. Lisäys palauttaa kortin (200), poisto ja tuonti tyhjän vastauksen (204). Kortin tunniste alkaa numerolla 1–9. Kuvapolun enimmäispituus on 512 merkkiä. Yksittäisen lisäyksen raja on 4 kt. Tuonnissa hyväksytään 1–400 korttia, 64-merkkinen heksatiiviste pienillä kirjaimilla ja enintään 512 kt. Palvelin käyttää tiivistettä tuontikuittina. Se ei laske sitä uudelleen sisällöstä.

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

Palvelin hyväksyy mallilta täsmälleen kolme eri nimistä ideaa. Merkkirajat ovat `title` 100, `reason` 500 ja `search` 80. Ylimääräiset kentät hylätään. Nimivertailu suosii normalisoitua täsmäosumaa ja sallii monisanaisen hakulauseen kokonaisina sanoina osana nimeä.

| HTTP | Toiminta |
| --- | --- |
| 400 / 413 | Korjaa kentät tai pienennä pyyntöä. |
| 401 / 403 | Tarkista kirjautuminen ja päivitä näkymä tilinvaihdon jälkeen. Myös sivustojen välinen pyyntö voidaan estää. |
| 404 | Tarkista API-polku. |
| 429 | Odota ennen uutta yritystä. Rajoitus voi tulla myös mallipalvelusta. |
| 500 / 502 | Sisäinen virhe, mallihäiriö tai kelpaamaton mallivastaus. |
| 503 / 504 | Tarkista palvelun asetukset ja oikeudet tai yritä aikakatkaisun jälkeen uudelleen. |

## TheMealDB

Tarkistettu 2.11.2026:

- https://www.themealdb.com/api.php
- https://www.themealdb.com/terms_of_use.php (sivulla päivityspäivä 1.7.2025)

Dokumentaatio sallii julkisen testitunnisteen `1` kehitys- ja opetuskäyttöön. Sovelluskauppajulkaisu vaatii maksullisen tilaajan tunnisteen. Laajempaa tuotantokäyttöä varten tarkistetaan silloin voimassa olevat ehdot ja tarvittaessa varmistetaan käyttö palveluntarjoajalta. Tämä projekti on kurssitoteutus, ei sovelluskauppajulkaisu.

Virallisia API-päätepisteitä käytetään ilman verkkosivujen scrapingia. Kuvia ei esitetä omina: käyttöliittymässä on linkki TheMealDB-lähteeseen. Tekijänoikeus- ja tavaramerkintöjä ei saa poistaa tai muuttaa. Kolmansien osapuolten sisältöön liittyvät oikeudet huomioidaan erillisessä jatkokäytössä.

| Toiminto | Polku suhteessa https://www.themealdb.com/api/json/v1/1/ |
| --- | --- |
| Nimihaku | search.php?s=Arrabiata |
| Kategoriat | categories.php |
| Kategorian reseptit | filter.php?c=Seafood |
| Reseptin tiedot | lookup.php?i=52771 |

`meals: null` käsitellään tyhjänä tuloksena. Virheellinen vastausrakenne tuottaa virhetilan. Vialliset yksittäiset reseptit ohitetaan. Ainesosat ja määrät luetaan kentistä 1–20; tyhjät ainesosat ohitetaan. Kategorian vastaus voi sisältää vain kortin perustiedot. Verkkohaut käyttävät AbortControlleria ja efektin aktiivisuustarkistusta. Vastaukset esitetään React-tekstinä, ei API:n tuottamana HTML:nä.
