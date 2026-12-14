# V2.1 – AI-hakujen hallinta

| Raja | Laajuus |
| --- | --- |
| 100 / päivä | Omistajan UID |
| 25 / päivä | Kukin tester-UID. Moodlen yhteinen tili jakaa yhden kiintiön. |
| 125 / päivä | Koko V2.1-palvelu. Muutettavissa asetuksella `AI_GLOBAL_DAILY_LIMIT`. |
| 6 / minuutti ja 2 rinnakkain | Yksi palvelinprosessi, kaikki käyttäjät yhteensä |

Omistajalle on varattu 100 hakua. Tester- ja user-tilien henkilökohtainen raja on 25. Ne jakavat vierailijoiden kanssa 25 hakua. Vierailijan enimmäisraja on 10 ja palvelin sallii vierailijan haut vain asetuksella `ALLOW_GUEST_AI=true`. Vieraiden tunnukset voivat vaihtua. Uusi tunnus tai uusi rekisteröityminen ei nollaa yhteistä laskuria.

Asetukset ovat [ympäristöesimerkissä](../.env.example). `AI_OWNER_RESERVE` suojaa omistajan osuuden. Muiden käytettävissä on enintään pienempi arvoista `AI_SHARED_DAILY_LIMIT` ja kokonaisraja vähennettynä varauksella. Roolikohtaiset asetukset määräävät käytettävän rajan. Profiilin dailyAiLimit tarkistaa alkuperäisen roolin oletusarvon. AI_PER_MINUTE rajaa Firestoressa viimeisen 60 sekunnin varaukset saman Suomen vuorokauden sisällä. Prosessiraja on lisäksi kuusi. Vanhojen erittelemättömien päiväkirjausten käyttö lasketaan varovaisesti myös yhteisestä osuudesta.

Vuorokausi vaihtuu keskiyöllä Europe/Helsinki. Näyttö kertoo henkilökohtaisen saldon ja erikseen yhteisen kiintiön täyttymisen. Päivitys tapahtuu haun jälkeen, ikkunan aktivoituessa ja minuutin välein näkyvässä välilehdessä.

[Express](../server/app.js) validoi syötteen ja prosessirajat ensin. [Varaus](../server/firebase.js) lukee yhdessä Firestore-transaktiossa profiilin, päivän käyttäjälaskurin, yhteislaskurin ja pyyntökuitin. Tallennuspolut ovat `recipeboxProfiles/{id}/days/{päivä}`, `recipeboxUsage/{päivä}` sekä `recipeboxProfiles/{id}/requests/{uuid}`. Laskuriin tai kuittiin ei tallenneta ruokatoiveita.

Vasta onnistunut varaus sallii Vertex AI -kutsun. Firestoren uusima tapahtuma ei toista mallikutsua. Sama UUID palauttaa 409. Uusi käsin lähetetty lomake saa uuden UUID:n. Virhe, keskeytys tai epäselvä laskutustila ei palauta varausta. Kuitit säilyvät toistaiseksi, joten arvioi säilytysaika ennen käytön laajentamista. Kiintiön täyttyessä reseptihaku ja suosikit ovat edelleen käytettävissä.

Gemini 3.5 Flash käyttää `thinkingLevel: MINIMAL` -asetusta ja 4096 tokenin vastausrajaa. Päättely voi silti käyttää tokeneita. Mallipyynnön aikaraja on 25 sekuntia ja reseptihakujen 5 sekuntia. [Mallin ohje](https://cloud.google.com/vertex-ai/generative-ai/docs/thinking).

Kutsuraja ei aseta euromääräistä kulukattoa. Tarkista myös laskutus, budjettihälytykset ja Google Cloudin kiintiöt. Vanha IAP-versio käyttää erillistä kutsupolkua. Pidä sen käyttöoikeudet rajattuina ylläpitäjälle, tarkista ryhmien kautta perityt oikeudet ja estä kurssin pääsy vanhaan palveluun ennen testitilin jakamista.
