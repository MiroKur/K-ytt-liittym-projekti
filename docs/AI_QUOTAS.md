# V2.1 – AI-hakujen hallinta

| Raja | Laajuus |
| --- | --- |
| 100 / päivä | Omistajan UID |
| 25 / päivä | Kukin tester-UID. Moodlen yhteinen tili jakaa yhden kiintiön. |
| 125 / päivä | Koko V2.1-palvelu. Muutettavissa asetuksella `AI_GLOBAL_DAILY_LIMIT`. |
| 6 / minuutti ja 2 rinnakkain | Yksi palvelinprosessi, kaikki käyttäjät yhteensä |

Vuorokausi vaihtuu keskiyöllä aikavyöhykkeellä Europe/Helsinki myös kesäajan vaihtuessa. Käyttöliittymän jäljellä oleva määrä on pienempi henkilökohtaisesta ja yhteisestä saldosta. Esimerkiksi jos testerillä on jäljellä 12 hakua ja sovelluksella 3, käyttäjä näkee 3. Tilanne tarkistetaan kirjautuessa, haun jälkeen, ikkunan aktivoituessa ja näkyvässä välilehdessä minuutin välein. Lukemisesta voi aiheutua Firestore-kuluja.

[Express](../server/app.js) validoi syötteen ja prosessirajat ensin. [Varaus](../server/firebase.js) lukee yhdessä Firestore-transaktiossa profiilin, päivän käyttäjälaskurin, yhteislaskurin ja pyyntökuitin. Tallennuspolut ovat `recipeboxProfiles/{id}/days/{päivä}`, `recipeboxUsage/{päivä}` sekä `recipeboxProfiles/{id}/requests/{uuid}`. Laskuriin tai kuittiin ei tallenneta ruokatoiveita.

Vasta onnistunut varaus sallii Vertex AI -kutsun. Firestoren uusima tapahtuma ei toista mallikutsua. Sama UUID palauttaa 409. Uusi käsin lähetetty lomake saa uuden UUID:n. Virhe, keskeytys tai epäselvä laskutustila ei palauta varausta. Kuitit säilyvät toistaiseksi, joten arvioi säilytysaika ennen käytön laajentamista. Kiintiön täyttyessä reseptihaku ja suosikit ovat edelleen käytettävissä.

Gemini 3.5 Flash käyttää `thinkingLevel: MINIMAL` -asetusta ja 4096 tokenin vastausrajaa. Päättely voi silti käyttää tokeneita. Mallipyynnön aikaraja on 25 sekuntia ja reseptihakujen 5 sekuntia. [Mallin ohje](https://cloud.google.com/vertex-ai/generative-ai/docs/thinking).

Kutsuraja ei aseta euromääräistä kulukattoa. Tarkista myös laskutus, budjettihälytykset ja Google Cloudin kiintiöt. Vanha IAP-versio käyttää erillistä kutsupolkua. Pidä sen käyttöoikeudet rajattuina ylläpitäjälle, tarkista ryhmien kautta perityt oikeudet ja estä kurssin pääsy vanhaan palveluun ennen testitilin jakamista.
