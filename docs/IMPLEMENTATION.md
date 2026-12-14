# Toteutushistoria

## V2 · 14.12.2026

[Git-historia](https://github.com/MiroKur/K-ytt-liittym-projekti/commits/main/) ja yhdistetyt muutokset selittävät, miten selainversiosta tuli kahdessa ympäristössä toimiva sovellus.

| Pull request | Keskeinen muutos |
| --- | --- |
| [#1](https://github.com/MiroKur/K-ytt-liittym-projekti/pull/1) ja [#2](https://github.com/MiroKur/K-ytt-liittym-projekti/pull/2) | Ensiversio, paluun korjaus ja käyttöliittymän tarkistus marraskuussa. |
| [#3](https://github.com/MiroKur/K-ytt-liittym-projekti/pull/3) | Gemini, syötteiden ja vastausten tarkistus sekä mobiilinäkymän kohdistus. |
| [#4](https://github.com/MiroKur/K-ytt-liittym-projekti/pull/4) | Palvelintallennus, IAP ja vanhojen suosikkien tuonti. Muutos sisältyy projektin koontihaaran historiaan. |
| [#5](https://github.com/MiroKur/K-ytt-liittym-projekti/pull/5) ja [#8](https://github.com/MiroKur/K-ytt-liittym-projekti/pull/8) | Pilvikohde, nimetyn kannan tarkistus ja ympäristöasetukset. |
| [#7](https://github.com/MiroKur/K-ytt-liittym-projekti/pull/7) | `08dfc3d` poisti BuildKit-kohtaisen RUN --mount -riippuvuuden. Yhdistetty `a84b15c`. |
| [#6](https://github.com/MiroKur/K-ytt-liittym-projekti/pull/6) | `2ebb613` täsmensi olemassa olevan recipebox-runtime-tilin. Yhdistetty `7d791c9`. |

#6 ja #7 lähtivät samasta versiosta `5300a43`. Ensimmäinen muutti README:tä, julkaisuohjetta ja [Cloud Shell -skriptiä](cloud-shell.sh), toinen vain Dockerfilea. Kummankin kärki on mukana mainissa. Dockerin rakennukseen sisältyvissä sovellustiedostoissa ei ollut eroja versioiden `08dfc3d` ja `7d791c9` välillä. [Julkaistun revision](DEPLOYMENT.md) tarkka lähdecommit vaatii rakennuksen alkuperätiedot.

## Wikin julkaiseminen

Kun dokumentaatio on yhdistetty mainiin, avaa [Wiki Home](https://github.com/MiroKur/K-ytt-liittym-projekti/wiki/Home) ja valitse **Edit**. Avaa [valmis lähde](WIKI_HOME.md) GitHubissa, valitse **Raw** ja kopioi Markdown. Korvaa Home-sivun sisältö, valitse **Preview**, tarkista linkit ja valitse **Save Page**. Erillinen Figma-sivu säilyy. Lisää Word-loppuraportti vasta, kun se on docs-kansiossa ja voit kopioida GitHubista tiedoston todellisen osoitteen.

## Historiallinen toteutusraportti 16.11.2026

Alla oleva tilanne on säilytetty vertailua varten. [Nykyiset testitulokset](TESTING.md) ja [loppuraportti](FINAL_REPORT.md) kuvaavat palautusversiota.

### Lähtötilanne ja muutokset

Puhdas työkopio kloonattiin haarasta `feature/recipebox-mvp`, jonka viimeisin commit oli `3e16cd8`. PR #1 oli jo yhdistetty mainiin (merge `046e139`); sen viimeisimmän haaracommitin push- ja PR-CI-ajot olivat onnistuneet. Jatkokehitys tehtiin mainista uudelle haaralle `feature/recipebox-polish`. Paikallisia muutoksia ei ollut eikä force pushia käytetty. AGENTS.md-tiedostoa ei löytynyt. README, aiempi toteutusraportti, Jira-lista ja Word-suunnitelman teksti luettiin.

Chromiumin kuvissa kortin ja kategoriasuositusten vinonuoli näkyi puuttuvana merkkinä. Merkki vaihdettiin oikealle osoittavaan nuoleen. Suosikeista avatun reseptin paluulinkki sanoi virheellisesti ”Takaisin resepteihin”, vaikka kohde oli suosikit; teksti korjattiin ja olemassa olevaa regressiopolkua täydennettiin. React-, Vite-, CSS-, TheMealDB- ja localStorage-rakenne säilyi.

### Visuaalinen tarkistus

Chromiumissa kuvattiin oikean API:n hakutulos, reseptitiedot ja suosikit leveyksillä 390, 768 ja 1440 px. [Kuvakaappaukset](screenshots/2026-11-16/) ovat koko sivun kuvia. Niistä arvioitiin asettelu, kuvat, typografia ja ohjeiden luettavuus: 390 px:ssa sisältö on yhdessä sarakkeessa, 768 px:ssa kortit ovat kahdessa sarakkeessa ja 1440 px:ssa kolmessa; tarkistetun reseptin ohje ja kuva näkyivät luettavina. Kuvissa käytettiin yhtä oikeaa reseptiä, joten ne eivät osoita kaikkien mahdollisten pitkien nimien sopivuutta. Vinonuolen puuttuva merkki korjattiin. Kuvat on otettu korjauksen jälkeen.

Käyttäjän antama [Figma Make -linkki](https://www.figma.com/make/DYdPyw4kCFPkyzAEHriuSk/RecipeBox-Recipe-App-Prototype?t=PGpCr3oyDaXLCeTV-1) tallennettiin README:hen. Figma-yhteys ilmoitti toisella tilillä käyttöoikeusvirheen ja toisella Make-tiedoston olevan tukematon; suora verkkoyhteys estyi 403-vastaukseen. Prototyypin sisältöä tai Figma-vastaavuutta ei ole varmennettu. Käytetty annettua värilinjaa.

### Tarkistukset

- `npm run build`: onnistui.
- `npm run test:unit`: 4/4 onnistui.
- `npm test`: Chromium 14/14 onnistui; Firefoxin 14 tapausta estyivät selaimen käynnistyessä virheeseen `Could not find profile folder`. Koko komento epäonnistui siksi paikallisesti. Testit käyttävät vakioituja API-vastauksia.
- GitHub Actions [ajo 43901002492](https://github.com/MiroKur/K-ytt-liittym-projekti/actions/runs/43901002492), commit `8b28797`: build, yksikkötestit ja molempien selainten Playwright-ajot onnistuivat.
- `git diff --check`: onnistui.
- `npm run preview`: tuotantokoonti avautui Chromiumissa, myös suora hash-reitti `#/recipe/52771` latasi reseptin.
- Oikea TheMealDB, Chromium ilman mock-vastauksia: englanninkielinen Arrabiata-haku; Chicken-kategoria ja tyhjennys; haun ja kategorian keskinäinen tyhjennys; resepti, ainesosat, määrät ja ohje; suosikin lisäys, päivityksessä säilyminen, avaaminen ja poisto; paluu hakutuloksiin; suora URL, päivitys sekä selaimen takaisin ja eteen. Sivun JavaScript-virheitä tai epäonnistuneita verkkopyyntöjä ei havaittu lopullisella ajokerralla (Reactin kehitystilan perutut pyynnöt rajattiin pois).
- Ympäristön HTTPS-välityspalvelin aiheutti Chromiumissa `ERR_CERT_AUTHORITY_INVALID`; oikean API:n tarkistuksessa selainkontekstissa ohitettiin varmennevirheet. Sovelluksen asetuksia ei muutettu. Tämä on testin ympäristörajaus.
- Vakioidut testit kattavat muun muassa tyhjän haun ja tuloksen, puuttuvan kuvan, tallennuksen luku- ja kirjoitusvirheet, API-virheen ja uudelleenyrityksen, viivästyneen vastauksen sekä näppäimistöhaun ja näkyvän kohdistuksen. Koko pääpolkua ei ole vielä varmennettu yksinomaan näppäimistöllä eikä ruudunlukijalla.

### Avoinna

Figma-vertailu, koko näppäimistö- ja ruudunlukijapolku, ulkopuolinen käyttäjätesti, demo, video, itsearviointi ja Moodle-palautus vaativat edelleen tarkistuksen tai tekemisen. Julkaisua tai yhdistämistä ei tehty tämän työskentelykerran aikana. Aiemman 2.11.2026 toteutusvaiheen tiedot ovat Git-historiassa.
