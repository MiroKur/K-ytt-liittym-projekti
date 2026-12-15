# RecipeBox V2.1 – kirjautuminen ja henkilökohtaiset suosikit

**Jatkokehitysversio.** V2.0 on esittelyvideon ja [alkuperäisen loppuraportin](docs/FINAL_REPORT.md) kurssiversio. V2.1 tukee Firebase Authenticationin sähköposti-, Google- ja vierailijakirjautumista. Vanha pilvilinkki avaa V2.0:n. V2.1:n ensimmäinen Cloud Run -julkaisu käynnistettiin hyväksytystä main-commitista `c1723a3414806c946082bbe0474a9aea0616c6d2` CI-uusinnan onnistuttua. [Julkaisutiedot](docs/DEPLOYMENT.md) ja [testitulokset](docs/TESTING.md). **[Avaa RecipeBox V2.1 – kirjautumissivu](https://recipebox-v21-1010930032595.europe-north1.run.app/)**. Tekijän tuotantokuvakaappaus vahvistaa kirjautumissivun avautumisen. Kirjautumisen, App Checkin, Geminin, Firestoren ja kiintiöiden varsinaiset tuotantotestit sekä revision tunniste ovat vielä vahvistamatta.

<img src="docs/screenshots/v21/login.png" width="270" alt="RecipeBoxin kirjautumissivu ja tieto kurssin yhteisestä kiintiöstä">

Kuva on paikallisesta Auth-emulaattorista. Uusi käyttäjä vahvistaa sähköpostinsa ennen pilvisuosikkeja ja AI-hakuja. Vierailija voi selata reseptejä ja tallentaa suosikkeja selaimeen. Vierailijoiden AI on oletuksena suljettu. Päivän 125 hausta 100 on varattu omistajalle. Muut tilit jakavat 25 hakua. AI vaatii Firebase App Checkin ja reCAPTCHA Enterprisen. Tilin tietosuojavalikossa voi jättää poistopyynnön.

- [Kirjautuminen ja Firebase Console](docs/AUTHENTICATION.md) · [Käyttäjien hyväksyntä ja sulkeminen](docs/USER_MANAGEMENT.md) · [AI-kiintiöt](docs/AI_QUOTAS.md)
- [Julkaisu erilliseen recipebox-v21-palveluun](docs/DEPLOYMENT.md) · [Testaus](docs/TESTING.md) · [Tietoturva](docs/SECURITY.md)

Node 24:llä paikallisen SQLite-version saa käyntiin komennoilla `npm ci`, `npm run build` ja `npm run server` ilman .env-tiedostoa. Avaa http://localhost:3001. Kirjautumisen testaus vaatii Firebase-tilan. Aja `npx playwright install --with-deps chromium firefox` ja `bash scripts/check-emulators.sh` Java 21 -ympäristössä. Testit eivät tarvitse pilvitunnuksia.

---

# RecipeBox V2.0 – kurssiversio

**Miro Kuronen · AIC24SP · Satakunnan ammattikorkeakoulu**

Käyttöliittymäprojekti · Yksilötyö · 14.12.2026

RecipeBox auttaa löytämään ruoan kahdesta lähtötilanteesta. Kun tiedät ruokalajin, hae se nimellä tai selaa kategorioita. Kun tiedät vain jääkaapin sisällön ja käytettävissä olevan ajan, pyydä kolme ruokaideaa. Tallenna kiinnostavat reseptit omaan kokoelmaan.

[GitHub](https://github.com/MiroKur/K-ytt-liittym-projekti) · [Jira RK](https://insinoori-opinnot-24-28.atlassian.net/jira/core/projects/RK/board?filter=&groupBy=none) · [Esittelyvideo](https://youtu.be/NQdUlcBF9I0) · [Figma](https://www.figma.com/make/DYdPyw4kCFPkyzAEHriuSk/RecipeBox-Recipe-App-Prototype?t=PGpCr3oyDaXLCeTV-1) · [Pilvisovellus](https://recipebox-v2-1010930032595.europe-north1.run.app/) · [Wiki](https://github.com/MiroKur/K-ytt-liittym-projekti/wiki)

[Alkuperäinen suunnitelma](docs/RecipeBox_projektisuunnitelma.docx) · [Suunnitelma ja toteuma](docs/PROJECT_CHANGES.md) · [Loppuraportti ja itsearviointi](docs/FINAL_REPORT.md)

> Pilvisovellus edellyttää sallittua Google-tiliä. Tekijä vahvisti kirjautumisen onnistuneen. Pilven tietokanta- ja mallikutsujen tarkistukset on eroteltu [testiraportissa](docs/TESTING.md).

## Kokeile sovellusta

1. Hae **Reseptit**-sivulla `Arrabiata` tai valitse kategoria. Hakutavat korvaavat toisensa. Ohjeet ovat pääosin englanniksi.
2. Avaa kortti, tarkista ainekset ja valitse **Tallenna**. Löydät reseptin jatkossa kohdasta **Suosikit**.
3. Kokeile **Ruokaideat**-lomaketta, jos Gemini on käytössä. Vain TheMealDB:stä löytyneet osumat linkitetään. Tarkista ainekset ja allergeenit itse.

![V2:n Ruokaideat-lomake, johon on täytetty kasvisruokatoive, aika ja ainekset](docs/screenshots/2026-12-14/ruokaideat.png)

Paikallinen tuotantokoonti 14.12.2026 ennen lähetystä. Kuvassa on esimerkkisyöte.

| Reseptihaku tietokoneella | Reseptitiedot puhelimessa |
| --- | --- |
| ![Arrabiata-haun tulos](docs/screenshots/2026-11-16/rb-search-1440.png) | <img src="docs/screenshots/2026-11-16/rb-detail-390.png" width="145" alt="Ainekset ja ohje mobiilissa"> |

Alemmat kuvat ovat [16.11.2026 testatusta versiosta](docs/screenshots/2026-11-16/). V2 lisäsi Ruokaideat-navigaation ja palvelintallennuksen.

## Käynnistys main-haarasta

Käytä Node.js 24:ää ja npm:ää. Paikallinen haku ja SQLite-suosikit toimivat ilman Google-tunnuksia. Reseptit vaativat verkkoyhteyden.

```bash
git clone --branch main https://github.com/MiroKur/K-ytt-liittym-projekti.git
cd K-ytt-liittym-projekti
npm ci
```

| Käyttö | Projektin juuressa | Osoite |
| --- | --- | --- |
| Kehitys | Aja `npm run server` ja toisessa terminaalissa `npm run dev`. | http://localhost:5173 |
| Paikallinen tuotantokoonti | Pysäytä kehityspalvelimet. Aja `npm run build` ja sitten `npm run server`. | http://localhost:3001 |

React, JavaScript ja CSS muodostavat käyttöliittymän. Vite välittää kehitystilassa `/api`-pyynnöt porttiin 3001. Tuotannossa Node.js ja Express tarjoavat myös sivut. Selain hakee reseptit suoraan TheMealDB:stä. Express hoitaa tunnistuksen, suosikit ja Gemini-kutsut.

Paikalliset suosikit edellyttävät samaa selainprofiilia, isäntänimeä ja istuntoevästettä. Pilven Firestore-kokoelma on erillinen. [Käyttöohjeessa](docs/USER_GUIDE.md) kerrotaan vanhojen selaimeen tallennettujen suosikkien tuonnista.

### Valinnainen Gemini paikallisesti

Tarvitset Google Cloud CLI:n, oikeuden käyttää Vertex AI:ta sekä laskutuksen tarkistuksen. Kopioi [.env.example](.env.example) nimelle `.env`, jos tiedostoa ei vielä ole. Pidä `STORAGE_BACKEND=sqlite`. Tarkista `GOOGLE_CLOUD_PROJECT=recipebox-517714`, `GOOGLE_CLOUD_LOCATION=global` ja `GEMINI_MODEL=gemini-3.5-flash`.

```bash
gcloud auth application-default login
gcloud auth application-default set-quota-project recipebox-517714
```

Käynnistä Express uudelleen. ADC-tunnukset pysyvät palvelimella. Älä käytä salaisuuksille `VITE_`-etuliitettä. Lomakkeen lähetys välittää toiveet Vertex AI:lle ja voi aiheuttaa kustannuksia.

## Testaus ja dokumentaatio

```bash
npm run build
npm run test:unit
npx playwright install --with-deps chromium firefox
npm test -- --workers=2
```

[GitHub Actions](https://github.com/MiroKur/K-ytt-liittym-projekti/actions/workflows/checks.yml) · [Testitulokset ja rajoitukset](docs/TESTING.md) · [Julkaisu ja emulaattori](docs/DEPLOYMENT.md)

- **Kehittäjälle** – [Arkkitehtuuri](docs/ARCHITECTURE.md), [API](docs/API.md), [tietoturva](docs/SECURITY.md)
- **Projektin seuranta** – [Toteutushistoria](docs/IMPLEMENTATION.md), [Jira-yhteenveto](docs/JIRA.md), [jatkokehitys](docs/ROADMAP.md)
- **Ylläpito** – Tarkista laskutus ennen ilmoitettua kokeilujakson päättymistä 29.12.2026. [Wikin etusivun lähde](docs/WIKI_HOME.md)
