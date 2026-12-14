# RecipeBox V2 – loppuraportti ja itsearviointi

**Miro Kuronen · AIC24SP · Satakunnan ammattikorkeakoulu**

Käyttöliittymäprojekti · Yksilöprojekti · 14.12.2026

## 1 Johdanto

Reseptiä etsiessäni minulla on joskus mielessä tietty ruoka. Toisinaan tiedän vain, mitä jääkaapissa on ja kuinka paljon aikaa voin käyttää ruoanlaittoon. RecipeBoxin lähtökohtana oli ensimmäinen tilanne. Projektin aikana laajensin sovellusta niin, että myös jälkimmäisestä tilanteesta pääsee alkuun.

Tavoitteena oli tehdä puhelimella ja tietokoneella toimiva sovellus, jota voisin käyttää opintojakson jälkeen. Oppimistavoitteisiin kuuluivat käyttäjäpolun suunnittelu, React-komponentit, ulkoisen rajapinnan käyttö ja virhetilanteiden testaaminen.

## 2 Suunnittelu, työn hallinta ja rajaus

Syyskuun suunnitelmassa määrittelin pääpoluksi reseptin haun, avaamisen, tallentamisen ja löytämisen myöhemmin. Suunnittelin Figmassa tarkasteltaviksi näkymiksi haun, reseptitiedot ja suosikit. Prototyypin nimi ja linkki voitiin tarkistaa, mutta toteutuksen visuaalista vastaavuutta ei ole vahvistettu.

Vastasin yksin rajauksesta, toteutuksen valinnoista, tarkistuksista ja esittelystä. Suunnitelmassa tehtävien seurantaan ehdotettiin Todoistia ja GitHub Projectsia. Palautukseen valitsin Jira RK:n. GitHubin haarat ja pull requestit osoittavat muutosten järjestyksen. Jiran tehtäväkohtaista valmistumisastetta ei voitu todentaa.

Marraskuun versio toteutti alkuperäisen pääpolun. Joulukuussa lisäsin palvelimen, tunnistautumisen, tietokannat ja tekoälyn, jotka olin aluksi rajannut pois. [Suunnitelman vertailu](PROJECT_CHANGES.md) kuvaa päätösten vaikutukset. Ostoslista, omat reseptit ja ravintoarvot jäivät jatkokehitykseen.

## 3 Käyttöliittymän toteutus

Toteutin näkymät Reactilla, JavaScriptillä ja CSS:llä. Vite hoitaa kehitysympäristön ja koonnin. Vaalea tausta, valkoiset kortit ja metsänvihreät toimintopainikkeet toistuvat näkymästä toiseen. Suosikkipainikkeessa myös teksti ja saavutettava tila muuttuvat.

Nimihaku ja kategoriavalinta tyhjentävät toisensa. Näin käyttäjä näkee, mihin tulos perustuu. Hakuohje kertoo reseptien englanninkielisyydestä ennen hakua. Jos vastaus on tyhjä, käyttäjä voi vaihtaa hakusanaa. Verkkovirheen jälkeen saman haun voi uusia. Aiemman haun vastaus ei saa korvata uudempaa tulosta.

Yksi konkreettinen korjaus liittyi paluuseen. Suosikeista avatun reseptin linkki vei oikeaan paikkaan, mutta sen teksti lupasi paluun reseptihakuun. Korjasin tekstin lähtönäkymän mukaiseksi. Ruokaideoissa sama periaate säilyttää ehdotukset ilman uutta mallikutsua.

## 4 Tekninen ratkaisu

Selain hakee TheMealDB:stä kortit ja avatun reseptin tiedot. Node.js- ja Express-palvelin käsittelee suosikit ja tekoälypyynnöt. Kehityksessä Vite välittää rajapintakutsut, kun taas tuotannossa Express tarjoaa myös valmiin käyttöliittymän. Ratkaisu mahdollistaa tavallisen reseptihaun mallipalvelun häiriön aikana.

### Ruokaideat ja tiedon luotettavuus

Käyttäjä antaa ruokatoiveen ja voi rajata ehdotuksia valmistusajalla, aineksilla, ruokavaliolla ja lisätoiveella. Palvelin tarkistaa syötteet ennen Vertex AI -kutsua. Zod tarkistaa Geminin JSON-vastauksesta kolme erilaista ehdotusta ja niiden kentät. Vasta tämän jälkeen palvelin hakee TheMealDB:stä reseptit nimien perusteella.

Ratkaisun tärkeä raja on, että todellinen reseptilinkki osoittaa reseptin löytyneen. Se ei takaa reseptin vastaavan ruokavaliota tai arvioitua valmistusaikaa. Ilman osumaa käyttäjä näkee idean ilman linkkiä. Palvelin rajaa kutsujen määrää ja kestoa.

### Suosikkien pysyvyys

Ensimmäinen versio käytti localStoragea. V2:ssa paikallinen SQLite tallentaa kortit selainistunnon perusteella. Pilvessä Firestore erottaa kokoelmat IAP:n vahvistaman käyttäjän mukaan. Istuntoevästeen katoaminen katkaisee pääsyn paikalliseen kokoelmaan, vaikka tiedosto säilyisi. Vanhan selainkopion voi tuoda erikseen ja poistaa vasta vahvistuksen jälkeen.

## 5 Pilvijulkaisu ja tietoturva

Cloud Build rakentaa Docker-kuvan Artifact Registryyn. Cloud Runin palvelu käyttää omaa palveluidentiteettiä. Paikallinen kehitys käyttää ADC-tunnuksia. IAP valvoo pääsyä ja Express tarkistaa allekirjoitetun käyttäjätiedon. Firestoren suora asiakaskäyttö on määritetty suljetuksi. Palvelimen IAM-oikeuksien lisäksi tarvitaan sovelluksessa omistajakohtainen rajaus.

Rakennuksessa ongelmaksi osoittautui Dockerin BuildKit-kohtainen toiminto, joka poistettiin. Julkaisuskripti kohdistettiin olemassa olevaan palvelutiliin. Pilvijulkaisu ja liikenteen siirto onnistuivat 14.12.2026. Google-Managed OAuth esti ensin henkilökohtaisen tilin pääsyn. Käyttäjäyleisö ja testitila muutettiin ja oman OAuth-asiakkaan määritys aloitettiin. Tämän jälkeen pääsin kirjautumaan henkilökohtaisella tilillä ja sovellus avautui.

## 6 Testaus ja käytettävyys

Palautusversion lähdekoodilla läpäistiin 19 Node-testiä, 40 selaintestiä ja erillinen Firestore-emulaattoritesti. Selaintestit kattoivat Chromiumin ja Firefoxin sekä asettelun 390, 768 ja 1440 pikselin leveyksillä. Oikealla TheMealDB-datalla tarkistettiin lisäksi näppäimistöllä haku, avaaminen ja suosikkien käsittely. [Testiraportti](TESTING.md) erottaa ympäristöongelmat sovelluksen toiminnasta.

Käyttöliittymän vahvuus on, että sama kortti ja tallennustapa toistuvat eri näkymissä. Käytettävyyden kannalta epävarminta on, ymmärtääkö ensikäyttäjä englanninkielisen haun sekä ruokaidean ja varsinaisen reseptin eron. Ulkopuolista käytettävyystestiä tai kattavaa ruudunlukijatestiä ei ole vahvistettu. Näistä syistä arvio perustuu toteutukseen ja testattuihin polkuihin.

## 7 Tulokset ja itsearviointi

Alkuperäinen käyttäjäpolku toimii ja sovelluksesta on paikallinen sekä pilveen julkaistu versio. Esittelyvideo on kuvattu. Pilven kirjautuminen varmistui erikseen. Oikean Gemini-kutsun ja Firestore-tallennuksen toiminta pilvessä edellyttää vielä omaa tuloskirjausta.

Pidän onnistuneena sitä, että samaa hakua, korttia ja reseptisivua voitiin hyödyntää myös uusissa toiminnoissa. Opin seuraamaan yhtä käyttäjän toimintoa käyttöliittymästä palvelimelle ja tietokantaan. Esimerkiksi tallennuksen testaaminen vaati sekä näkyvän painiketilan että palvelimen uudelleenkäynnistyksen jälkeisen tietokantatuloksen tarkistamista.

Suurin parannuskohteeni on työn rajaaminen. Suunnitelman 60–80 tuntia oli arvio, eikä toteutuneesta työmäärästä ole kattavaa kirjanpitoa. Julkaisu osui määräpäivälle. Seuraavassa projektissa testaisin kirjautumisen kohdekäyttäjän tilillä jo ensimmäisen pilviversion yhteydessä ja varaisin erillisen viikon käyttäjäpalautteelle.

Hyödynsin ChatGPT:tä ideoinnissa, rajauksen ja toteutusvaihtoehtojen arvioinnissa sekä virheiden tulkinnassa. Codex tuki ohjelmointia, testien laatimista ja ajamista, vianrajausta, versionhallintaa sekä dokumentaation kokoamista. Arvioin tuloksia vertaamalla ehdotuksia lähdekoodiin, testituloksiin ja sovelluksen käyttäytymiseen. Vastuu valinnoista ja palautettavasta työstä on minulla.

## 8 Jatkokehitys

Ensimmäisenä tarkistaisin kokeilujakson laskutuksen ja pilvitallennuksen palautettavuuden. Seuraavaksi pyytäisin ulkopuolista käyttäjää löytämään illallisen annetuista aineksista ja tallentamaan sen. Tulosten perusteella kehittäisin ainesosahakua ja omien reseptien tukea. [Jatkokehityssuunnitelma](ROADMAP.md) sisältää tehtävien hyväksymiskriteerit.

## 9 Lähteet ja projektin linkit

- Kuronen, M. (2026). [Ruokareseptisovelluksen projektisuunnitelma](RecipeBox_projektisuunnitelma.docx), 28.9.2026.
- RecipeBox. [Toteutushistoria](IMPLEMENTATION.md), [testitulokset](TESTING.md) ja [julkaisutiedot](DEPLOYMENT.md). Julkaisun ja kirjautumisen tilanne perustuu myös tekijän ilmoitukseen.
- [TheMealDB API](https://www.themealdb.com/api.php), [Vite](https://vite.dev/guide/) ja [Cloud Runin IAP-ohje](https://cloud.google.com/run/docs/securing/identity-aware-proxy-cloud-run).

[GitHub](https://github.com/MiroKur/K-ytt-liittym-projekti) · [Jira RK](https://insinoori-opinnot-24-28.atlassian.net/jira/core/projects/RK/board?filter=&groupBy=none) · [Esittelyvideo](https://youtu.be/NQdUlcBF9I0) · [Figma](https://www.figma.com/make/DYdPyw4kCFPkyzAEHriuSk/RecipeBox-Recipe-App-Prototype?t=PGpCr3oyDaXLCeTV-1) · [Pilvisovellus](https://recipebox-v2-1010930032595.europe-north1.run.app/) · [Wiki](https://github.com/MiroKur/K-ytt-liittym-projekti/wiki)
