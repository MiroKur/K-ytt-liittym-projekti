import { Link } from "react-router-dom";
import { useState } from "react";
import { RecipeGrid } from "../components/RecipeCard";
import StatusMessage from "../components/StatusMessage";

function Backup({ favorites }) {
  const [confirm, setConfirm] = useState(false);
  if (!favorites.backupCount) return null;
  return (
    <section className="backup">
      <h2>Selaimen varmuuskopio</h2>
      {!favorites.imported ? (
        <>
          <p>
            Selaimessa on aiempia suosikkeja ({favorites.backupCount}). Tuo ne
            nykyiseen kokoelmaasi. Sama resepti tallennetaan vain kerran.
          </p>
          <button
            className="primary"
            disabled={favorites.busy}
            onClick={favorites.importBackup}
          >
            Tuo suosikit
          </button>
        </>
      ) : (
        <>
          <p>Suosikit on tuotu. Varmuuskopio on edelleen selaimessa.</p>
          {favorites.canDelete &&
            (confirm ? (
              <>
                <p>
                  Poistetaanko vanha varmuuskopio tästä selaimesta? Palvelimen
                  suosikit säilyvät.
                </p>
                <button
                  disabled={favorites.busy}
                  onClick={() => setConfirm(false)}
                >
                  Peruuta
                </button>{" "}
                <button
                  disabled={favorites.busy}
                  onClick={favorites.removeBackup}
                >
                  Vahvista poisto
                </button>
              </>
            ) : (
              <button
                disabled={favorites.busy}
                onClick={() => setConfirm(true)}
              >
                Poista varmuuskopio
              </button>
            ))}
        </>
      )}
    </section>
  );
}

export default function Favorites({ favorites }) {
  return (
    <section className="page-section">
      <p className="eyebrow">OMA RESEPTIKOKOELMASI</p>
      <h1>Suosikit</h1>
      <p className="page-intro">
        Hyvät löydöt talteen seuraavaa kokkaushetkeä varten.
      </p>
      {!favorites.ready ? (
        favorites.busy ? (
          <StatusMessage title="Ladataan suosikkeja…" />
        ) : (
          <StatusMessage
            title="Suosikit eivät ole saatavilla"
            retry={favorites.retry}
          >
            Voit silti hakea reseptejä.
          </StatusMessage>
        )
      ) : (
        <>
          <p className="storage-note">
            {favorites.guest
              ? "Vierailijan suosikit tallentuvat tähän selaimeen."
              : favorites.google
                ? "Suosikit tallentuvat käyttäjätiliisi liitettyyn kokoelmaan."
                : "Suosikit tallentuvat paikalliselle palvelimelle. Tämän selaimen eväste antaa pääsyn kokoelmaan. Evästeen poistaminen katkaisee pääsyn."}
          </p>
          <Backup favorites={favorites} />
          {favorites.items.length ? (
            <RecipeGrid meals={favorites.items} favorites={favorites} />
          ) : (
            <>
              <StatusMessage title="Ei vielä suosikkeja">
                Etsi kiinnostava resepti ja paina Tallenna.
              </StatusMessage>
              <Link className="primary inline-link" to="/">
                Etsi reseptejä →
              </Link>
            </>
          )}
        </>
      )}
    </section>
  );
}
