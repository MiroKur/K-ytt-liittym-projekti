# V2.1 – kurssitilin käyttö

Avaa erikseen jaettu V2.1-osoite ja kirjaudu saamallasi sähköpostilla ja salasanalla. Käytä **Näytä**-painiketta vain yksityisessä tilanteessa. Yläpalkissa näkyvät tilin tyyppi ja jäljellä olevat haut. Kun AI-haut loppuvat, tavallinen haku toimii edelleen.

**Samalla kurssitunnuksella jaetaan 25 AI-hakua päivässä sekä kaikki suosikit.** Älä tallenna yksityistä tietoa. Kirjaudu lopuksi ulos. Jos tunnus on suljettu tai unohtunut, ota yhteys kurssin ylläpitäjään. Alla oleva alkuperäinen pilvilinkki koskee V2.0:aa.

# Reseptin löytäminen ja tallentaminen

Avaa [pilvisovellus](https://recipebox-v2-1010930032595.europe-north1.run.app/) sallitulla Google-tilillä tai käynnistä [paikallinen versio](../README.md). Pilvisovelluksen katseluoikeus on tilikohtainen.

1. Valitse **Reseptit**. Kirjoita esimerkiksi `Arrabiata` ja paina Enter tai **Hae reseptejä**. Suomenkielinen käyttöliittymä näyttää englanninkieliset reseptit.
2. Vaihtoehtoisesti valitse kategoria. Valinta tyhjentää nimihaun ja uusi haku poistaa kategorian. Tyhjennä valinta palataksesi alkuun.
3. Avaa **Katso resepti**. Tarkista ainekset, määrät ja ohje. Paluulinkki vie siihen näkymään, josta avasit reseptin.
4. Valitse **Tallenna** kortissa tai reseptisivulla. Tarkista **Tallennettu** ja avaa **Suosikit**. Päivitä sivu ja tarkista, että kortti säilyi. Paina samaa sydänpainiketta poistaaksesi suosikin.

## Kun et tiedä mitä valmistaa

Valitse **Ruokaideat**. Kirjoita esimerkiksi ”rapeaa kasvisruokaa”, ajaksi 30 ja aineksiksi ”tofu, porkkana”. Valitse **Ehdota kolmea ruokaa**. Vain ruokatoive on pakollinen. Lähetys käyttää Vertex AI:ta ja voi maksaa.

Avaa resepti idean nimestä tai linkistä, jos osuma löytyi. Ilman linkkiä idea on edelleen luettavissa. Palaa ehdotuksiin sovelluksen paluulinkillä. Sivun uudelleenlataus tyhjentää ehdotukset ja lomakkeen. Tarkista aina reseptin ainekset ja ruokavalion sopivuus itse.

### Suosikit

`STORAGE_BACKEND=sqlite` luo automaattisesti tiedoston `data/recipebox.sqlite3`. Satunnainen HttpOnly-eväste antaa pääsyn paikalliseen kokoelmaan vuoden ajan. Evästeen poistaminen tai vanheneminen katkaisee pääsyn. Käytä samaa selainprofiilia ja samaa isäntänimeä. Firestore-tilassa Google IAP tunnistaa käyttäjän jokaisella API-pyynnöllä, joten sama tili voi käyttää kokoelmaansa eri laitteilla. Paikallinen SQLite ja Firestore ovat eri kokoelmia.

Avaa **Suosikit** alkuperäisessä selaimessa ja samassa osoitteessa (protokolla, isäntänimi ja portti). Jos avaimesta `recipebox.favorites.v1` löytyy aiempi kokoelma, valitse **Tuo suosikit**. Tuonti ei korvaa saman tunnisteen reseptiä eikä poista selaintietoja. Tuonnin jälkeen voit erikseen valita **Poista varmuuskopio** ja **Vahvista poisto**. Muuttunutta varmuuskopiota ei poisteta. Uusi Cloud Run -osoite ei voi lukea localhostin tai toisen verkkotunnuksen selaintietoja.

## Jos jokin ei toimi

- Tyhjä tulos tarkoittaa, että haku valmistui. Kokeile lyhyempää englanninkielistä nimeä. Yhteysvirheessä käytä uudelleenyritystä.
- Jos suosikin tallennus epäonnistuu, tarkista palvelin ja lataa lista uudelleen ennen uutta yritystä. Kortti ei sisällä koko valmistusohjetta, joten avaaminen vaatii yhteyden TheMealDB:hen.
- Jos Google estää pääsyn, tarkista valittu tili ja pyydä ylläpitäjää tarkistamaan testikäyttäjät ja IAP-oikeudet. Mallipalvelun häiriössä voit käyttää tavallista hakua.
