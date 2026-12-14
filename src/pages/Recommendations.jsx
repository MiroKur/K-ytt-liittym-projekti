import { api, refresh, snapshot } from "../services/session";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useResource } from "../hooks/useResource";
import StatusMessage from "../components/StatusMessage";
import "./recommendations.css";

const endpoint = "/api/recommendations";

async function checkStatus(signal) {
  const res = await api(endpoint + "/status", {
    signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
  });
  if (!res.ok) throw new Error();
  return (await res.json()).configured;
}

function Ideas({ items }) {
  return (
    <section className="ideas" aria-labelledby="ideas-heading">
      <h2 id="ideas-heading" tabIndex={-1}>
        Kolme ruokaideaa
      </h2>
      <p>
        Tarkista reseptin ainesosat itse, etenkin jos sinulla on allergioita.
        TheMealDB:n resepti voi poiketa ehdotuksesta.
      </p>
      <div className="ideas-grid">
        {items.map(({ title, reason, recipe, lookupFailed }, index) => (
          <article key={title}>
            <span className="idea-number" aria-hidden="true">
              0{index + 1}
            </span>
            <h3>{title}</h3>
            <p>{reason}</p>
            {recipe ? (
              <Link
                to={"/recipe/" + recipe.id}
                state={{ from: "/recommendations" }}
              >
                {recipe.name} <span aria-hidden="true">→</span>
              </Link>
            ) : (
              <small>
                {lookupFailed
                  ? "Reseptihakua ei voitu tehdä."
                  : "Vastaavaa reseptiä ei löytynyt."}
              </small>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

export default function Recommendations({ session, onUpdate }) {
  const profile = snapshot().profile;
  const status = useResource(checkStatus, []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const request = useRef(null);
  const { fields = {}, items } = session;
  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    if (items && !loading && !error && status.status !== "loading") {
      const heading = document.getElementById("ideas-heading");
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: "start" });
    }
  }, [items, loading, error, status.status]);

  function change(event) {
    const { name, value } = event.target;
    setError("");
    onUpdate({ fields: { ...fields, [name]: value } });
  }

  async function submit(event) {
    event.preventDefault();
    if (request.current) return;
    if (!fields.craving?.trim()) {
      setError("Kerro ensin, millaista ruokaa haluaisit.");
      event.currentTarget.elements.craving.focus();
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError("");
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(35000),
    ]);
    try {
      const res = await api(endpoint, {
        method: "POST",
        headers: {
          "Idempotency-Key": crypto.randomUUID(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...fields,
          minutes: Number(fields.minutes) || undefined,
        }),
        signal,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error || "Ruokaideoiden haku epäonnistui. Yritä uudelleen.",
        );
        return;
      }
      if (
        !Array.isArray(data.recommendations) ||
        data.recommendations.length !== 3
      )
        throw new Error();
      onUpdate({ fields, items: data.recommendations });
    } catch {
      if (!controller.signal.aborted)
        setError(
          signal.aborted
            ? "Haku kesti liian kauan. Yritä uudelleen."
            : "Yhteys ruokaideapalveluun katkesi. Yritä uudelleen.",
        );
    } finally {
      request.current = null;
      void refresh();
      setLoading(false);
    }
  }

  return (
    <section className="page-section recommendations">
      <div className="ideas-intro">
        <p className="eyebrow">Ruokaideat · Gemini</p>
        <h1>
          Mitä minun <em>tekee mieli?</em>
        </h1>
        <p>
          Kerro, mitä kaipaat lautasellesi. Gemini ehdottaa kolmea ruokaa ja
          perustelee valintansa.
        </p>
      </div>
      {profile?.enabled === false ? (
        <p>
          Vierailijan AI-haut on poistettu käytöstä. Kirjaudu omalle tilillesi
          käyttääksesi ruokaideoita.
        </p>
      ) : status.status === "loading" ? (
        <p role="status">Tarkistetaan palvelua…</p>
      ) : !status.data ? (
        <StatusMessage
          title={
            status.status === "error"
              ? "Ruokaideapalveluun ei saatu yhteyttä"
              : "Geminiä ei ole määritetty palvelimella"
          }
          retry={status.retry}
        >
          Voit edelleen hakea reseptejä ja käyttää suosikkeja.
        </StatusMessage>
      ) : (
        <form className="ideas-form" onSubmit={submit}>
          <fieldset disabled={loading} onChange={change}>
            <div>
              <label htmlFor="craving">Millaista ruokaa haluat?</label>
              <input
                id="craving"
                name="craving"
                required
                maxLength={120}
                defaultValue={fields.craving}
                placeholder="Esim. jotain tulista ja rapeaa"
              />
            </div>
            <div>
              <label htmlFor="minutes">Valmistusaika enintään (min)</label>
              <input
                id="minutes"
                name="minutes"
                type="number"
                min="1"
                max="240"
                defaultValue={fields.minutes}
                placeholder="Esim. 30"
              />
            </div>
            <div>
              <label htmlFor="ingredients">Mitä jääkaapista löytyy?</label>
              <textarea
                id="ingredients"
                name="ingredients"
                maxLength={400}
                rows={2}
                defaultValue={fields.ingredients}
                placeholder="Esim. porkkanaa, tofua ja inkivääriä"
              />
            </div>
            <div>
              <label htmlFor="diet">Ruokavalio</label>
              <input
                id="diet"
                name="diet"
                maxLength={80}
                defaultValue={fields.diet}
                placeholder="Esim. vegaaninen"
              />
            </div>
            <div className="ideas-wide">
              <label htmlFor="wishes">Muita toiveita?</label>
              <input
                id="wishes"
                name="wishes"
                maxLength={300}
                defaultValue={fields.wishes}
                placeholder="Esim. kaikki yhdellä pannulla"
              />
            </div>
            <div className="ideas-actions ideas-wide">
              <p>
                Vain ruokatoive on pakollinen. Lähettäessäsi jaat lomakkeen
                tiedot Geminin kanssa.
              </p>
              <button className="primary" type="submit">
                {loading ? "Haetaan ideoita…" : "Ehdota kolmea ruokaa"}{" "}
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </fieldset>
          {loading && (
            <span className="sr-only" role="status">
              Haetaan ideoita…
            </span>
          )}
          {error && (
            <p className="ideas-error" role="alert">
              {error}
            </p>
          )}
        </form>
      )}
      {items && !loading && !error && <Ideas items={items} />}
    </section>
  );
}
