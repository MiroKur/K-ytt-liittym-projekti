# Testaus ja käytettävyys 14.12.2026

Lähtökohtana oli [main 7d791c9](https://github.com/MiroKur/K-ytt-liittym-projekti/commit/7d791c9e9b4518f55db0db91f4331df2493e3cfb) puhtaasta kloonista. Debian 13, Node.js 24.24.0, npm 11.21.3, Chromium 158.0.8127.0 ja Playwrightin Firefox 157.0. Testaus tehtiin ennen dokumentointimuutoksia. [Aiemmat havainnot](IMPLEMENTATION.md) koskevat omaa ajankohtaansa.

## Mitä pystyttiin osoittamaan?

| Tarkistus | Tulos ja rajaus |
| --- | --- |
| `npm ci` ja `npm run build` | Onnistuivat. npm varoitti mm. protobufjs-asennusskriptistä. |
| `npm run test:unit` | 19/19. Node-testeissä on mukana oikea SQLite ja paikallinen HTTP-palvelin. Ulkoiset palvelut korvattiin testivastauksilla. |
| `npm test -- --workers=2` | Aluksi 40 käynnistysvirhettä puuttuvien selainten vuoksi. Korjatussa ympäristössä Chromium 20/20 ja Firefox 20/20, yhteensä 40/40. |
| `npm run test:firestore` | 1/1 Java 21 -emulaattorilla 1.19.8. Nimetty kanta `recipebox` projektissa `demo-recipebox`. |
| Tuotantokoonti paikallisesti | `node server/index.js`, etusivu HTTP 200 ja `/healthz` palautti `{"ok":true}`. |
| Docker | Docker-komento ja palvelin puuttuivat. Kontin koonti ja kontin oma terveystarkistus jäivät ajamatta. |
| Laaduntarkistus | `git diff --check` läpäisty. [Actions](https://github.com/MiroKur/K-ytt-liittym-projekti/actions/workflows/checks.yml) ilmoitti lähtöcommitin push-ajon onnistuneeksi. |

Playwrightin Chromium-lataus estyi (HTTP 403). Uusinta käytti npm-paketin `@sparticuz/chromium` selainta projektin ulkopuolelta ja asetusta `RECIPEBOX_CHROMIUM_EXECUTABLE=/tmp/chromium`. Firefox latautui vaihtoehtoisesta jakeluosoitteesta. Emulaattorin ohjeen tarkistussummassa oli ylimääräinen etunolla. Tiedoston koko ja MD5 vastasivat firebase-tools 13.35.1:n tietoja ennen ajoa. [Korjattu ohje](DEPLOYMENT.md) sisältää SHA-256-tarkistuksen.

## Automaation kattavuus

| Testilähde | Tarkistukset |
| --- | --- |
| [Reseptipalvelu](../tests/mealdb.test.js) | Puuttuvat ainekset, määrät, kuvien osoitteet, null, väärä rakenne, hakusanan koodaus ja peruutussignaali. |
| [Selaimen pääpolut](../tests/recipebox.spec.js) | Tyhjä syöte, ei osumia, puuttuva resepti tai kuva, kategoriavirhe, uudelleenyritys, viivästynyt vanha vastaus, suosikin lisäys ja poisto, näppäimistöhaku ja fokus. Vaakavieritys tarkistetaan leveyksillä 390, 768 ja 1440 px. |
| [Tuonti](../tests/migration.spec.js) | Vahvistettu poisto, muuttunut tai keskeytynyt tuonti ja palvelinvirhe. |
| [Suosikit ja IAP](../tests/favorites.test.js) | Oikea Node-prosessin uudelleenkäynnistys tiedostopohjaisella SQLitella, eristys, omistajan vaihto ja paikallisilla avaimilla allekirjoitetut JWT:t. Puuttuva tai viallinen tunniste, väärä yleisö, myöntäjä, allekirjoitus ja vanheneminen. |
| [Mallirajapinta](../tests/recommendations.test.js) | Syöterajat, puuttuvat asetukset, virheellinen JSON, kaksoiskappaleet, ylimääräinen tunniste, linkitys, aikakatkaisu, kaksi rinnakkaista ja kuusi kutsua minuutissa. |
| [Ideanäkymä](../tests/recommendations.spec.js) | Mobiilin kolme ehdotusta, paluu ilman uutta kutsua, asetusten puute ja uusinta syötteitä menettämättä. |
| [Emulaattori](../tests/firestore.integration.js) | Kaksi omistajaa, sama reseptitunniste, tuontikuitti, poisto ja uusi tietokanta-asiakas. Ei testaa pilven IAM-asetuksia. |

[Playwrightin palvelin](../tests/browser-server.js) käyttää muistinvaraista SQLitea ja porttia 5174. [Työnkulku](../.github/workflows/checks.yml) ajaa Ubuntu-ympäristössä Node 24:llä asennuksen, koonnin, Node-testit ja selaimet pull requesteissa sekä main- ja feature-haarojen push-tapahtumissa. Emulaattori ja Docker eivät kuulu työnkulkuun. [Toistettavat komennot](../README.md).

## Oikeat palvelut ja käytettävyys

**TheMealDB.** Paikallinen tuotantoversio avattiin Chromiumissa. Suora verkkoyhteys epäonnistui. Ympäristön välityspalvelimella ja testiselaimen varmennevirheiden ohituksella Arrabiata-haku, reseptin avaaminen, ainesosat, tallennus, suosikkeihin siirtyminen, sivun päivitys ja poisto onnistuivat. Ohjaus tehtiin Tab- ja Enter-näppäimillä sekä tekstinsyötöllä, päivitys selaimen automaatiolla. Työpöydän hausta siirryttiin 390 px:n näkymään. Sovelluksen varmenneasetuksia ei muutettu.

**Google Cloud.** Tekijän mukaan julkaisu ja liikenteen siirto onnistuivat. Osoite ohjasi Googlen kirjautumiseen ja tekijä vahvisti sovelluksen avautuneen henkilökohtaisella tilillä. Aidon Vertex AI -vastauksen, Firestore-kirjoituksen ja kahden pilvitilin eristyksen tulokset puuttuvat. [Hyväksymisohje](DEPLOYMENT.md).

**Käytettävyysarvio.** Kolmen kohdan navigaatio ja lähtönäkymään palaaminen helpottavat ehdotusten vertailua. Hakukentän kieliohje on tarpeen, sillä suomalainen käyttäjä saattaa kokeilla ensin suomea. Tyhjä tulos ja yhteysvirhe ohjaavat eri toimiin. Mobiilissa pitkä resepti vaatii vieritystä. Testaa seuraavaksi, löytääkö käyttäjä takaisin aineksiin ohjetta lukiessaan. Ohituslinkki, kohdistus ja tilaviestit tukevat näppäimistökäyttöä. Ruudunlukijan ilmoitusjärjestys, suurennus, ulkopuolinen käyttäjätesti ja Figma-vastaavuus ovat avoimia.
