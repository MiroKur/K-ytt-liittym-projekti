# Tunnistautuminen ja tietojen suojaus

## Kuka saa tehdä mitä?

| Toimija | Rajaus |
| --- | --- |
| Käyttäjä | OAuth mahdollistaa kirjautumisen. IAP tarkistaa palvelun käyttöoikeuden (`roles/iap.httpsResourceAccessor`). Testing-tilassa tarkista myös testikäyttäjäluettelo. |
| IAP-palveluagentti | `roles/run.invoker` antaa välityspalvelulle oikeuden kutsua suojattua Cloud Run -palvelua. Älä avaa palvelua yleisölle. |
| Cloud Runin palveluidentiteetti | `recipebox-runtime@recipebox-517714.iam.gserviceaccount.com` käyttää Vertex AI:ta ja Firestorea rooleilla `roles/aiplatform.user` ja `roles/datastore.user`. |
| Rakennustili | `roles/run.builder` kuuluu rakennustilille. Julkaisija tarvitsee oikeuden käyttää valittua palvelutiliä (`iam.serviceAccounts.actAs`). |

Paikallinen Application Default Credentials (ADC) käyttää kehittäjän kirjautumista. Cloud Runissa asiakaskirjastot saavat lyhytikäiset tunnukset liitetyn palveluidentiteetin kautta. JSON-avain ei kuulu konttiin, selaimeen eikä Git-historiaan.

## Käyttäjien erottelu

[auth.js](../server/auth.js) tarkistaa IAP:n JWT-allekirjoituksen Googlen avaimilla (ES256), myöntäjän, palvelukohtaisen yleisön, voimassaolon ja kentät `sub`, `iat` sekä `exp`. Enimmäisikä on 11 minuuttia ja kellopoikkeaman toleranssi 30 sekuntia. Omistaja johdetaan SHA-256-tiivisteellä tunnisteesta ja etuliitteestä. Tiiviste on pseudonyymi.

Firestore-polut ovat `recipeboxUsers/{owner}/favorites/{id}` ja `recipeboxUsers/{owner}/imports/{digest}`. Projektissa ilmoitettu suljettu Security Rules -käytäntö vastaa seuraavaa sääntöä. Käytössä olevaa sääntöversiota ei luettu konsolista.

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

Sääntö sulkee suoran asiakaskäytön. Palvelinkirjasto käyttää IAM-oikeuksia, joten Expressin on rajattava jokainen kysely itse. Kirjoituksen `X-RecipeBox-Owner` estää vanhan välilehden kirjoituksen tilinvaihdon jälkeen. Päivitä näkymä vaihtaessasi tiliä.

Paikallinen SQLite käyttää satunnaista HttpOnly-evästettä (SameSite Strict). Käytä vain omalla koneella. Express kuuntelee kaikkia verkkoliitäntöjä, joten pidä portti poissa julkisesta verkosta. Cloud Runissa sovellus torjuu SQLite- ja emulaattoriasetukset.

## Tietojen minimointi

- Käytä ruokatoiveissa vain ruoan valmistukseen tarvittavia tietoja. Vertex AI saa lomakkeen ja TheMealDB saa englanninkieliset haut. Suosikkikantaan tallennetaan kortit ja tuontikuitit.
- Älä tallenna lokeihin tai kuviin kirjautumisen paluuosoitteita, evästeitä, tunnuksia tai OAuth-salaisuuksia. Tarkista myös testijäljet ennen jakamista.
- Pidä `.env`, ADC ja paikallinen tietokanta työpuun ulkopuolella tai ohitettuina. Tarkista [Git-rajaukset](../.gitignore) ja [kontin tiedostorajat](../.dockerignore) ennen muutoksia. Peru mahdollinen vuotanut tunnus heti ja tarkista käyttölokit.

Katso [testien kattavuus](TESTING.md) ja [julkaisuympäristö](DEPLOYMENT.md).
