# V2.1 – kirjautuminen

## Valmistele olemassa oleva projekti

1. Avaa [Firebase Console](https://console.firebase.google.com/project/recipebox-517714/authentication/users) ja varmista projekti `recipebox-517714`. Valitse Authentication → Sign-in method → Email/Password. Ota sähköposti ja salasana käyttöön. Jätä sähköpostilinkki pois.
2. Owner- ja tester-tilit ovat olemassa. Tarkista niiden UID:t konsolista. Ota käyttöön Google (määritä tukiosoite) ja Anonymous. Salli sähköpostirekisteröinti, ota käyttöön sähköpostiosoitteiden luetteloinnin esto ja määritä salasanakäytäntö, vahvistus- ja palautusviestit.
3. Tarkista Project settings → General → Your apps -kohdasta olemassa olevan web-sovelluksen asetukset. Käytä Web API -avainta vain Firebaseen. Tarkista avainrajaukset ja Authenticationin sallitut verkkotunnukset. Lisää tarvittaessa julkaistun palvelun tarkka isäntänimi. Tarkista myös paikallisen osoitteen tarve ennen oikeaa paikallistestiä.
4. [Hyväksy tilit erikseen](USER_MANAGEMENT.md). Firebase-kirjautuminen yksin ei anna pääsyä RecipeBoxin dataan. Opiskelija ei tarvitse Google Cloud -tunnusta eikä IAM-roolia.

## Käynnistys ja istunto

[Palvelin](../server/firebase.js) palauttaa `GET /api/config` -pyynnöllä tilan ja julkiset kentät `projectId`, `apiKey`, `authDomain` ja `appId`. Asetukset luetaan käynnistyksessä. Muutos edellyttää palvelimen uudelleenkäynnistystä tai uutta Cloud Run -revisiota. Käyttöliittymäkoontia ei tarvita. Analytics, Storage ja Firestore eivät kuulu selaimen SDK-käyttöön.

[Istuntopalvelu](../src/services/session.js) käyttää Firebase Web SDK:n välilehtikohtaista tallennusta. Sivun päivitys palauttaa istunnon. SDK huolehtii ID-tokenin uusimisesta. React avaa sovellusnäkymän vasta `/api/me`-tarkistuksen jälkeen. Uloskirjautuminen poistaa näkymän ja hakuehdot osoitteesta. Vanhan istunnon keskeneräiset vastaukset hylätään. Yhteiskoneella kirjaudu aina ulos ja sulje välilehti.

Express tarkistaa jokaisen suojatun pyynnön `verifyIdToken(token, true)` -kutsulla ja hakee hyväksynnän Firestoresta. Uudet salasanakäyttäjät saavat vahvistusviestin. Vahvistamaton tili saa /api/me-reitiltä 428 ja muihin suojattuihin pyyntöihin 403. Varmennettu Google- tai sähköpostitili saa automaattisesti user-profiilin. Anonyymi saa guest-roolin ja käyttää selaimen avainta recipebox.guest.favorites. Testitili käyttää salasanaa. Tunniste, rooli ja kiintiö johdetaan palvelimella. Julkisiksi jäävät käyttöliittymän tiedostot, `/healthz` ja `/api/config`. TheMealDB on ulkopuolinen julkinen palvelu.

| Tila | Käyttö |
| --- | --- |
| `local` | Vain kehitys, SQLite ja paikallinen selainistunto. |
| `iap` | Erillinen IAP-suojattu palvelu, Firestore ja oikea IAP_AUDIENCE. |
| `firebase` | V2.1, Firestore ja Firebase Admin SDK. Tuotannossa puutteelliset asetukset pysäyttävät käynnistyksen. |

Käytä [esimerkkiasetuksia](../.env.example) vain paikalliseen kehitykseen. Oikeassa Firebase-tilassa paikallinen ADC voi lukea ja muuttaa oikeaa tietokantaa. Suosi [emulaattoreita](TESTING.md).

Lähteet · [Firebase-istunnot](https://firebase.google.com/docs/auth/admin/manage-sessions) · [Tunnisteen tarkistus](https://firebase.google.com/docs/auth/admin/verify-id-tokens) · [Web SDK](https://firebase.google.com/docs/auth/web/password-auth)

## Tilin yhdistäminen

Valitse varmennetun user-tilin yläpalkista toinen kirjautumistapa. Vahvista nykyinen tili salasanalla tai Googlen ikkunassa. Firebase linkittää toisen kirjautumistavan samaan UID:hen. Jos se kuuluu jo toiselle UID:lle, keskeytä. Sovellus ei kopioi tietoja sähköpostiosoitteen perusteella. Tarkista Firebase Authenticationin tilien linkitysasetukset ja testaa samannimiset tilit ennen julkaisua. Rajaa jaetun kurssitilin käyttöaikaa. Tunnuksen haltijat voivat käyttää Firebase Authin omia tilinhallintatoimintoja suoraan.
