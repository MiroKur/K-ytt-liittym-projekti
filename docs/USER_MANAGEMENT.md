# V2.1 – hyväksytyt käyttäjät

## Profiilien luonti

Käytä ylläpitäjän suojattua päätettä ja tarkistettua versiota. Asenna riippuvuudet `npm ci`. Käytä oman ylläpitotilisi ADC:tä. Se tarvitsee oikeuden lukea Firebase-tili ja luoda profiili nimettyyn kantaan. Älä anna opiskelijoille näitä oikeuksia.

Tarkista [Firebase-tilit](AUTHENTICATION.md) ennen komentoja. Syötä UID kehotteeseen, ei salasanaa. Tarkista omistajan UID erityisen huolellisesti. Esimerkin testitili sulkeutuu 28.12.2026 klo 23.59 Suomen aikaa. Valitse todellinen arviointiaika ennen ajoa.

```bash
gcloud auth application-default login
gcloud auth application-default set-quota-project recipebox-517714
read -rp 'Omistajan Firebase UID: ' owner_uid
RECIPEBOX_UID="$owner_uid" node scripts/provision.js owner "Omistaja"
read -rp 'Testitilin Firebase UID: ' tester_uid
RECIPEBOX_UID="$tester_uid" node scripts/provision.js tester "Kurssitesti" 2026-12-28T21:59:00Z
unset owner_uid tester_uid
```

[Skripti](../scripts/provision.js) lukee olemassa olevan salasanatilin, tarkistaa ettei sitä ole poistettu käytöstä ja käyttää Firestoren `create`-operaatiota. Olemassa olevaa profiilia ei korvata. Viimeinen argumentti on valinnainen UTC-aika. Laskutusjakso ja testitilin voimassaolo ovat erillisiä.

Tietokanta on `recipebox`. Profiilin polku on `recipeboxProfiles/{id}`, jossa id on SHA-256 merkkijonosta `firebase:` ja Firebase UID peräkkäin. Kentät ovat `displayName`, `role`, `enabled`, `dailyAiLimit`, `createdAt` ja valinnainen `expiresAt`. Salasanat pysyvät Authenticationissa. Profiilin dokumenttitunnisteen voi laskea paikallisesti seuraavasti.

```bash
read -rp 'Firebase UID: ' uid
printf 'firebase:%s' "$uid" | sha256sum
unset uid
```

## Sulkeminen ja palautus

1. Aseta oikean profiilin `enabled` arvoksi `false`. Uudet API-pyynnöt estyvät. Jo ladattua sisältöä ei voi vetää takaisin.
2. Poista tili käytöstä Authenticationissa. Tarvittaessa peru istunnot ylläpitäjän Admin SDK:n `revokeRefreshTokens`-toiminnolla. Tarkista kirjautumisen esto myös avoimesta välilehdestä.
3. Jos salasana tai osoite muuttui, varmista UID ja tilin omistajuus ylläpitäjän tiedoista. Palauta hallittu osoite, vaihda salasana ja tarkista sovitut päättymisajat. Avaa vain tarvittavaksi ajaksi. Älä kierrätä vanhaa salasanaa.
4. Jaettu tili on väliaikainen. Kaikki käyttäjät voivat poistaa toistensa suosikkeja ja käyttää yhteisen kiintiön. Henkilökohtaiset tester-tilit poistavat tämän ongelman. Kirjautumissivun puuttuvat tilinhallintapainikkeet eivät estä Firebase API:n suoria tilinhallintakutsuja. Seuraa uusien tilien määrää ja rajoita rekisteröintinopeutta Firebase-konsolissa. Pidä palvelimen hyväksyntä aina käytössä.

## IAP-suosikkien tarkistus ja siirtosuunnitelma

Pilven vanhoja kokoelmia ei luettu tämän työn aikana. Älä oleta niiden olevan tyhjiä. Avaa vanha suojattu palvelu oikealla omistajatilillä ja tarkista suosikkimäärä. Varmista erikseen vanhan IAP-istunnon ja uuden Firebase-istunnon hallinta. Tarkista tunnisteet vain suojatussa ylläpitoympäristössä. Pelkkä sähköpostiosuma ei riitä.

Vanha omistaja on SHA-256 merkkijonosta `iap:` ja varmennetusta IAP:n sub-arvosta, uusi käyttää `firebase:`-etuliitettä ja varmennettua UID:tä. Tarkista molempien `recipeboxUsers/{id}/favorites`-alikokoelmat erikseen. Vanhempaa dokumenttia ei välttämättä ole. Tee ennen siirtoa varmistus ja luettelo puuttuvista reseptitunnisteista. Hyväksytä kohde ja määrä. Kopioi vain puuttuvat kortit luontioperaatioilla, tarkista lukumäärät ja pistokokeet kummallakin tilillä. Säilytä lähde sekä tieto lisätyistä korteista mahdollista palautusta varten. Älä siirrä tuontikuitteja, kiintiöitä tai rooleja äläkä käytä jaettua tiliä kohteena.

## Poistopyynnöt

Seuraa suljetun recipebox-kannan recipeboxDeletionRequests-kokoelmaa. Pyyntö sisältää aikaleiman ja saman UID-tiivisteen kuin profiili. Toistuva pyyntö on idempotentti. Käsittele manuaalisesti, varmista henkilöllisyys ja jaetun tilin omistajuus ennen poistoa. Selvitä anonyymin UID tarvittaessa vertaamalla Auth-tunnisteiden tiivisteitä. Sulje tili ja käsittele Auth-käyttäjä, profiili, päivät, kuitit, suosikit, tuonnit ja pyyntö säilytyskäytännön mukaan. Firestore ei poista alikokoelmia automaattisesti. Vierailija poistaa paikalliset tiedot selaimesta. Määritä ennen julkaisua vastuuhenkilö, yhteydenottotapa myös tilinsä menettäneille ja säilytysajat.
