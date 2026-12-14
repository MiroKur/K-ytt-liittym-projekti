import { useEffect, useState, useSyncExternalStore } from "react";
import {
  login,
  logout,
  refresh,
  snapshot,
  subscribe,
} from "../services/session";
import "../styles/session.css";

function Login({ message }) {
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
    if (!password.value) {
      password.focus();
      return setError("Anna salasana.");
    }
    setBusy(true);
    setError("");
    try {
      await login(email.value.trim(), password.value);
    } catch (e) {
      setError(
        e.code === "auth/too-many-requests"
          ? "Liian monta yritystä. Odota hetki."
          : e.code === "auth/network-request-failed"
            ? "Tarkista verkkoyhteys ja yritä uudelleen."
            : "Kirjautuminen epäonnistui. Tarkista sähköposti ja salasana.",
      );
      setBusy(false);
    }
  }
  return (
    <main className="login-page">
      <section className="login-panel">
        <div className="brand">
          <span className="brand-icon" aria-hidden="true">
            r.
          </span>
          Recipe<span>Box</span>
        </div>
        <h1>Kirjaudu sisään</h1>
        <p>Avaa suosikkisi ja löydä uusia ruokaideoita.</p>
        <form onSubmit={submit} noValidate aria-busy={busy}>
          <label htmlFor="email">Sähköposti</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            required
            aria-describedby="login-error"
          />
          <label htmlFor="password">Salasana</label>
          <div className="pass-field">
            <input
              id="password"
              name="password"
              type={visible ? "text" : "password"}
              autoComplete="current-password"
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
          <p id="login-error" role="alert">
            {error}
          </p>
          <button className="primary" type="submit" disabled={busy}>
            {busy ? "Kirjaudutaan…" : "Kirjaudu sisään"}
          </button>
        </form>
        <aside>
          <strong>Kurssin testitunnus</strong>
          <br />
          Suosikit ja 25 AI-hakua päivässä ovat yhteisiä kaikille samalla
          tunnuksella kirjautuville.
        </aside>
      </section>
    </main>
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
  if (current.phase === "login") return <Login message={current.message} />;
  if (!p) return children;
  return (
    <div key={current.version}>
      <div className="account">
        <strong>{p.role === "owner" ? "Omistaja" : "Testikäyttäjä"}</strong>
        <span role="status">
          {p.remaining
            ? "AI-hakuja jäljellä tänään " + p.remaining + " / " + p.limit
            : "Päivän AI-haut on käytetty. Reseptihaku ja suosikit ovat käytössä."}
        </span>
        <button onClick={() => logout()}>Kirjaudu ulos</button>
        {p.role === "tester" && (
          <small>
            Samalla testitunnuksella suosikit ja päivän 25 AI-hakua ovat
            yhteisiä.
          </small>
        )}
      </div>
      {children}
    </div>
  );
}
