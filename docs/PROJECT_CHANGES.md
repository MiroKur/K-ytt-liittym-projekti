# Suunnitelma ja toteuma

[Suunnitelma 28.9.2026, versio 1.0](RecipeBox_projektisuunnitelma.docx) säilyy alkuperäisenä. Vertailupäivä on 14.12.2026.

| Lähtökohta | Toteuma ja peruste | Vaikutus |
| --- | --- | --- |
| React, Vite, JavaScript ja CSS | Sama käyttöliittymäpohja, yhteiset kortit ja hash-reititys. | Peruspolkua voitiin jatkaa uudessa näkymässä. |
| Haku, kategoria, ohje ja suosikki | TheMealDB V1, vaihtoehtoiset haut, tunnistehaku ja tilaviestit. | Alkuperäinen polku säilyi. Ohje vaatii verkon. |
| localStorage | SQLite ja Firestore mahdollistavat pysyvän kokoelman palvelimella. Vanha kopio voidaan tuoda erikseen. | Tarvittiin istunto, käyttäjäeristys, tuontitesti ja palautussuunnitelma. |
| Oma palvelin ja tekoäly rajattu pois | Toiveiden, ajan, ainesten ja ruokavalion yhdistäminen johti Geminiin Vertex AI:n kautta. Express pitää tunnukset palvelimella ja validoi JSON-vastaukset. | Malliviive, kustannukset ja virheelliset ehdotukset vaativat aikarajat, kutsurajat ja erillisen reseptihaun. |
| Ei kirjautumista, julkaisutapa avoin | Yksityinen Cloud Run, IAP, OAuth, IAM ja ADC. Cloud Build rakentaa Docker-kuvan Artifact Registryyn. | Tilikohtainen käyttö tuli mahdolliseksi. Arvioijan käyttöoikeus on tarkistettava erikseen. |
| Playwright mahdollisuuksien mukaan | Node-testit, kaksi selainta ja CI sekä erillinen emulaattori. | Toistettavuus parani. Pilven käyttöoikeudet vaativat oman kokeen. |
| Todoist tai GitHub Projects, Figma | Palautuslinkkeinä Jira RK ja Figma Make. | Ulkopuolista katseluoikeutta tai prototyypin vastaavuutta ei ole vahvistettu. |

## Aikataulu ja riskit

Tavoitteena oli saada pääpolku toimimaan oikealla datalla 15.11. ja testattu kurssiversio valmiiksi 29.11. MVP:n toteutus näkyy 2.11. historiassa, oikean API:n tarkistus on kirjattu 16.11. Nämä päivät eivät osoita kaikkien välitavoitteiden täsmällistä valmistumista.

Suunniteltu palautus oli 13.12. ja määräpäivä 14.12. Pilven, tietokannan ja tekoälyn muutokset yhdistettiin määräpäivänä. Dockerin rakennusvirhe ja tilikohtainen OAuth-esto osoittivat, kuinka vähän aikaa kokonaisuuden varmistamiseen jäi. Paikallinen SQLite-versio tarjosi esittelylle varavaihtoehdon.

**60–80 tuntia oli työmääräarvio.** Kattavaa tuntikirjanpitoa ei ole käytettävissä. Commitien määristä ei voi laskea toteutuneita tunteja. Jatkossa ydintoiminnoille kannattaa määrittää oma hyväksymispäivä ja pilvelle erillinen testijakso. [Jäljelle jääneet tehtävät](ROADMAP.md).
