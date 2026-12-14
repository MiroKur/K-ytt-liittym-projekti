import { useEffect, useState, useSyncExternalStore } from "react";
import {
  login,
  api,
  linkAccount,
  verifyEmail,
  logout,
  refresh,
  snapshot,
  subscribe,
} from "../services/session";
import "../styles/session.css";

function Login({ message }) {
  const [mode, setMode] = useState("login");
  const [visible, show] = useState(false);
  const [error, setError] = useState(message);
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const { email, password } = event.currentTarget.elements;
    if (!email.value.trim() || !email.validity.valid) {
      email.focus();
      return setError("Anna kelvollinen sähköpostiosoite.");
    }
    if (mode !== "reset" && !password.value) {
      password.focus();
      return setError("Anna salasana.");
    }
    setBusy(true);
    setError("");
    try {
      await login(email.value.trim(), password?.value, mode);
      if (mode === "reset")
        setError("Jos tili löytyy, saat sähköpostiin palautusohjeet.");
      setBusy(false);
    } catch (e) {
      if (mode === "reset" && e.code === "auth/user-not-found") {
        setBusy(false);
        return setError("Jos tili löytyy, saat sähköpostiin palautusohjeet.");
      }
      setError(
        mode === "register"
          ? "Rekisteröinti epäonnistui. Tarkista tiedot tai kokeile kirjautua."
          : e.code === "auth/too-many-requests"
            ? "Liian monta yritystä. Odota hetki."
            : e.code === "auth/network-request-failed"
              ? "Tarkista verkkoyhteys ja yritä uudelleen."
              : "Kirjautuminen epäonnistui. Tarkista sähköposti ja salasana.",
      );
      setBusy(false);
    }
  }
  async function alternative(kind) {
    setBusy(true);
    try {
      await login(null, null, kind);
    } catch {
      setError(
        "Kirjautuminen epäonnistui. Kokeile uudelleen tai käytä sähköpostia.",
      );
      setBusy(false);
    }
  }
  const title = {
    login: "Kirjaudu sisään",
    register: "Luo tili",
    reset: "Palauta salasana",
  }[mode];
  return (
    <main className="login-page">
      <section className="login-panel">
        <div className="brand">
          <span className="brand-icon" aria-hidden="true">
            r.
          </span>
          Recipe<span>Box</span>
        </div>
        <h1>{title}</h1>
        <p>Avaa suosikkisi ja löydä uusia ruokaideoita.</p>
        <form key={mode} onSubmit={submit} noValidate aria-busy={busy}>
          <label htmlFor="email">Sähköposti</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            required
            aria-describedby="login-error"
          />
          {mode !== "reset" && (
            <>
              <label htmlFor="password">Salasana</label>
              <div className="pass-field">
                <input
                  id="password"
                  name="password"
                  type={visible ? "text" : "password"}
                  autoComplete={
                    mode === "register" ? "new-password" : "current-password"
                  }
                  required
                  aria-describedby="login-error"
                />
                <button
                  type="button"
                  aria-controls="password"
                  aria-label={visible ? "Piilota salasana" : "Näytä salasana"}
                  onClick={() => show(!visible)}
                >
                  {visible ? "Piilota" : "Näytä"}
                </button>
              </div>
            </>
          )}
          <p id="login-error" role="alert">
            {error}
          </p>
          <button className="primary" type="submit" disabled={busy}>
            {busy ? "Odota…" : title}
          </button>
        </form>
        <div className="login-options">
          {mode === "login" ? (
            <>
              <button disabled={busy} onClick={() => alternative("google")}>
                Jatka Google-tilillä
              </button>
              <button disabled={busy} onClick={() => alternative("guest")}>
                Jatka vierailijana
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  setMode("register");
                  setError("");
                }}
              >
                Luo tili
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  setMode("reset");
                  setError("");
                }}
              >
                Unohditko salasanan?
              </button>
            </>
          ) : (
            <button
              onClick={() => {
                setMode("login");
                setError("");
              }}
            >
              Takaisin kirjautumiseen
            </button>
          )}
        </div>
        <Privacy />
        <aside>
          <strong>Kurssin testitunnus</strong>
          <br />
          Suosikit ja AI-haut päivässä ovat yhteisiä kaikille samalla
          tunnuksella kirjautuville.
        </aside>
      </section>
    </main>
  );
}

function Privacy({ signedIn = false }) {
  const [status, setStatus] = useState("");
  async function remove() {
    if (!confirm("Lähetetäänkö tämän tilin tietojen poistopyyntö ylläpidolle?"))
      return;
    try {
      const response = await api("/api/deletion-request", { method: "POST" });
      if (!response.ok) throw Error();
      setStatus("Pyyntö tallennettu ylläpidon käsiteltäväksi.");
    } catch {
      setStatus("Pyyntö epäonnistui. Yritä uudelleen.");
    }
  }
  return (
    <details className="privacy">
      <summary>Tietosuoja ja tietojen poisto</summary>
      <p>
        Firebase käsittelee kirjautumistietoja. RecipeBox tallentaa profiilin,
        suosikit ja hakulaskurit sekä pyyntötunnisteet Firestoreen poistamiseen
        asti. Yhteisen testitilin käyttäjät näkevät samat suosikit. Vierailijan
        suosikit jäävät tähän selaimeen, kunnes tyhjennät sivuston tiedot.
      </p>
      <p>
        Ruokatoiveet lähetetään Vertex AI:lle ja reseptihaut TheMealDB:lle. Älä
        anna henkilötietoja. Google reCAPTCHA suojaa AI-hakuja.{" "}
        <a href="https://policies.google.com/privacy">Googlen tietosuoja</a> ·{" "}
        <a href="https://policies.google.com/terms">Ehdot</a>
      </p>
      {signedIn ? (
        <>
          <button onClick={remove}>Pyydä tietojeni poistamista</button>
          <p role="status">{status}</p>
        </>
      ) : (
        <p>Voit pyytää tietojen poistoa kirjautumisen jälkeen.</p>
      )}
    </details>
  );
}

function Verify() {
  const [notice, setNotice] = useState("");
  async function check(resend) {
    try {
      await verifyEmail(resend);
      setNotice("Vahvistusviesti lähetetty.");
    } catch {
      setNotice(
        "Vahvistus ei onnistunut. Tarkista sähköposti tai yritä hetken päästä uudelleen.",
      );
    }
  }
  return (
    <main className="login-page">
      <section className="login-panel">
        <h1>Vahvista sähköposti</h1>
        <p>Avaa sähköpostiisi lähetetty linkki ja palaa tänne.</p>
        <div className="login-options">
          <button onClick={() => check(false)}>Tarkista vahvistus</button>
          <button onClick={() => check(true)}>Lähetä uusi viesti</button>
          <button onClick={() => logout()}>Kirjaudu ulos</button>
        </div>
        <p role="status">{notice}</p>
        <Privacy />
      </section>
    </main>
  );
}

function LinkAccount({ providers }) {
  const [notice, setNotice] = useState("");
  const password = providers.includes("password");
  if (password && providers.includes("google.com"))
    return <span>Google ja sähköposti yhdistetty</span>;
  async function submit(event) {
    event.preventDefault();
    const field = event.currentTarget.elements.secret;
    const secret = field.value;
    field.value = "";
    try {
      await linkAccount(secret);
    } catch {
      setNotice(
        "Linkitys epäonnistui. Vahvista nykyinen tili ja tarkista, ettei tunnus ole jo käytössä.",
      );
    }
  }
  return (
    <details>
      <summary>
        {password ? "Yhdistä Google-tili" : "Lisää salasanakirjautuminen"}
      </summary>
      <form onSubmit={submit}>
        <label>
          {password
            ? "Nykyinen salasana"
            : "Uusi salasana nykyiselle sähköpostille"}{" "}
          <input
            required
            name="secret"
            type="password"
            autoComplete={password ? "current-password" : "new-password"}
          />
        </label>
        <button>Vahvista ja yhdistä</button>
      </form>
      <p role="status">{notice}</p>
    </details>
  );
}

export default function Session({ children }) {
  const current = useSyncExternalStore(subscribe, snapshot);
  const p = current.profile;
  useEffect(() => {
    if (!p) return;
    // Jaetun tunnuksen kiintiö voi muuttua toisellakin laitteella.
    const update = () => {
      if (!document.hidden) void refresh();
    };
    const timer = setInterval(update, 60000);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, [!!p]);
  if (current.phase === "failed")
    return (
      <main className="login-page">
        <div role="alert">
          Palveluun ei saatu yhteyttä.{" "}
          <button onClick={() => location.reload()}>Yritä uudelleen</button>
        </div>
      </main>
    );
  if (current.phase === "pending")
    return (
      <main className="login-page" role="status">
        Tarkistetaan istuntoa…
      </main>
    );
  if (current.phase === "verify") return <Verify />;
  if (current.phase === "login") return <Login message={current.message} />;
  if (!p) return children;
  return (
    <div key={current.version}>
      <div className="account">
        <strong>
          {
            {
              owner: "Omistaja",
              tester: "Testikäyttäjä",
              guest: "Vierailija",
              user: "Käyttäjä",
            }[p.role]
          }
        </strong>
        <span role="status">
          {p.enabled ? (
            <>
              AI-hakuja jäljellä tänään {p.personalRemaining} / {p.limit}
              {p.sharedRemaining === 0 && " · Yhteinen AI-kiintiö on täynnä."}
            </>
          ) : (
            "Suosikit tallentuvat selaimeen. Vierailijan AI-haut eivät ole käytössä."
          )}
        </span>
        {p.role === "user" && <LinkAccount providers={current.providers} />}
        <Privacy signedIn />
        <button onClick={() => logout()}>Kirjaudu ulos</button>
        {p.role === "tester" && (
          <small>
            Samalla testitunnuksella suosikit ja päivän AI-haut ovat yhteisiä.
          </small>
        )}
      </div>
      {children}
    </div>
  );
}
