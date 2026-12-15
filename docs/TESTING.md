# V2.1 – neljä roolia ja App Check

## Main-haaran julkaisutarkistus

[CI-ajo 49399949461](https://github.com/MiroKur/K-ytt-liittym-projekti/actions/runs/49399949461), commit `c1723a3414806c946082bbe0474a9aea0616c6d2`: ensimmäinen yritys epäonnistui 14.12.2026 UTC Firebase CLI:n välillisen npm-riippuvuuden `google-auth-library@11.4.1` latauksessa (HTTP 404). Tuotantokoonti, 25 Node-testiä, 40 selaintestiä ja Firestore-testi olivat jo onnistuneet. Docker-tarkistus jäi ensimmäisellä yrityksellä ajamatta. Saman commitin toinen yritys onnistui kaikissa vaiheissa, mukaan lukien emulaattorit ja Docker. Yhteensä 73 testiä (25 + 40 + 1 + 7) kehitysversion testijaon mukaan. Lähdekoodia ei muutettu eikä CI-porttia ohitettu. Havainto viittaa tilapäiseen paketin saatavuusongelmaan; tarkka ulkoinen syy ei ole tiedossa. Jatkossa Firebase CLI:n välillisten riippuvuuksien lukitseminen ja hallittu asennus parantavat toistettavuutta. Tuotantopalvelujen hyväksymistestaus on erillinen vaihe. Tekijän kuvakaappaus vahvistaa [V2.1-kirjautumissivun](https://recipebox-v21-1010930032595.europe-north1.run.app/) avautumisen; tunnistautumisen, Firestore-tallennuksen, App Checkin ja Gemini-kutsujen onnistumista ei päätellä tästä.

Paikallinen tuotantokoonti, 25 yksikkötestiä, 20 Chromium-regressiota ja seitsemän Firebase-integraatiotestiä läpäisivät. Auth-emulaattori simuloi Google-valintaa ja sähköpostin vahvistusta. Google-ikkunan gapi-kirjasto tarvitsee verkkoyhteyden. Paikallinen testiselain käytti välityspalvelimen vuoksi EMULATOR_PROXY_TLS=true-asetusta. App Check -tunnisteet simuloitiin. Tarkista erikseen tuotannon palautusviesti, reCAPTCHA, Google OAuth, laskutus ja pilvitallennus.

## Aiempi tarkistus

# V2.1 – testaus 14.12.2026

Paikallinen tarkistus tehtiin kehityshaaraan `feature/firebase-auth`, sovelluskoodi `785fa9b`. Node 24.24.0, Java 21 ja Linux. Testeissä käytettiin demo-recipebox-projektia, väliaikaisia testitilejä ja nimettyä paikallista recipebox-kantaa. GitHubin [työnkulku](../.github/workflows/checks.yml) ajaa myös emulaattorit ja kontin.

| Tarkistus | Paikallinen tulos |
| --- | --- |
| `npm ci`, `npm run build` ja `git diff --check` | Onnistuivat |
| `npm run test:unit` | 23/23, mukana [Firebase- ja asetustestit](../tests/firebase.test.js) |
| `npm test -- --workers=2` | Chromium 20/20 ja Firefox 20/20, aiemmat ominaisuudet |
| Firestore-emulaattori | 1/1, aiemman tallennusrajapinnan käyttäjäeristys |
| [Firebase-integraatio](../tests/firebase.integration.js) | 4/4, mukana Chromium-kirjautuminen sekä oikeat SDK:t paikallisia emulaattoreita vasten |

Selaintesti käy läpi kirjautumisvirheen, sähköpostin ja salasanan tarkistukset, salasanan näyttämisen, näppäimistön, istunnon palautuksen, uloskirjautumisen ja toisen käyttäjän tyhjän kokoelman. Leveydet ovat 390, 768 ja 1440 px. [Mobiilikuva](screenshots/v21/login.png) on otettu ennen testitietojen syöttämistä.

Käyttäjän sulku, peruutus ja väärä yleisö tarkistettiin Auth-emulaattorilla. Vanhentuneen ja väärennetyn tunnisteen SDK-virheet simuloitiin yksikkötesteissä. Emulaattori ei todenna Googlen tuotantoallekirjoitusta. Firestore-testit käyttävät oikeita transaktioita, viimeisen haun rinnakkaisia varauksia, satunnaisia pyyntöavaimia, 100/25/125-rajoja ja palvelinprosessin uudelleenkäynnistystä. Mallivirhe simuloitiin. Varsinaista Vertex AI -kutsua ei tehty.

## Toistaminen

```bash
npm ci
npm run build
npm run test:unit
npx playwright install --with-deps chromium firefox
npm test -- --workers=2
bash scripts/check-emulators.sh
bash scripts/check-container.sh
git diff --check
```

Emulaattorit edellyttävät Java 21:tä, curlia ja vapaita portteja 8787 ja 9099. Ensimmäisellä paikallisella yrityksellä eri ajoympäristöihin käynnistetyt emulaattorit eivät tavoittaneet toisiaan. Yhteinen skripti läpäisi tarkistuksen. Paikallinen Chromium määritettiin asetuksella `RECIPEBOX_CHROMIUM_EXECUTABLE`.

Docker puuttui paikallisesta ympäristöstä. [Ensimmäisessä CI-ajossa](https://github.com/MiroKur/K-ytt-liittym-projekti/actions/runs/49392545081) kuva rakentui, mutta käynnistyksen aikainen yhteyden katkaisu keskeytti curl-tarkistuksen. Korjattu tarkistus odottaa palvelua rajatusti ja vaatii tunnistamattomalta suosikkipyynnöltä 401:n. Katso [viimeisin Actions-ajo](https://github.com/MiroKur/K-ytt-liittym-projekti/actions/workflows/checks.yml) ennen julkaisua.

**Avoinna** ovat oikean V2.1-pilven kirjautuminen, IAM-oikeudet, Firestoren pääsynhallinta, Gemini, vanhojen suosikkien inventointi sekä [julkaisun hyväksymistesti](DEPLOYMENT.md).

---

## V2.0 – alkuperäiset testitulokset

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
