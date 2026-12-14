import { Denied } from "./firebase.js";
import express from "express";
import { authenticate } from "./auth.js";
import { favoritesRouter } from "./favorites.js";
import { searchMeals } from "../src/services/mealdb.js";
import { parseIdeas, preferences } from "./gemini.js";

const normalize = (name) =>
  name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

async function matchRecipe({ title, reason, search }, findMeals, signal) {
  const idea = { title, reason, recipe: null };
  const query = normalize(search);
  if (!query) return idea;
  try {
    const meals = await findMeals(search, signal);
    const match =
      meals.find((meal) => normalize(meal.name) === query) ??
      meals.find(
        (meal) =>
          query.includes(" ") &&
          (" " + normalize(meal.name) + " ").includes(" " + query + " "),
      );
    if (match && /^\d+$/.test(match.id)) {
      idea.recipe = { id: match.id, name: match.name };
    }
  } catch {
    idea.lookupFailed = true;
  }
  return idea;
}

function failure(res, status, error) {
  return res.status(status).json({ error });
}

function geminiFailure(res, error, signal) {
  const status = error.status ?? error.code;
  if (
    signal.aborted ||
    [408, 504, "ETIMEDOUT"].includes(status) ||
    ["AbortError", "TimeoutError"].includes(error.name)
  )
    return failure(res, 504, "Gemini ei vastannut ajoissa. Yritä uudelleen.");
  if (status === 429)
    return failure(
      res,
      429,
      "Geminin kutsuraja täyttyi. Odota hetki ja yritä uudelleen.",
    );
  if (
    [401, 403, 404].includes(status) ||
    /default credentials|invalid_grant|credentials file/i.test(error.message)
  )
    return failure(
      res,
      503,
      "Gemini ei ole käytettävissä. Tarkista palvelimen Google Cloud -kirjautuminen, käyttöoikeudet ja malliasetukset.",
    );
  return failure(
    res,
    502,
    "Gemini-palvelussa on häiriö. Yritä hetken kuluttua uudelleen.",
  );
}

export function createApp({
  store,
  identity,
  staticDir,
  generate,
  findMeals = searchMeals,
  runtime = { mode: "local" },
  quota,
  verifyApp,
  requestDeletion,
  timeoutMs = 25000,
}) {
  const app = express();
  app.disable("x-powered-by");
  // One local server shares the budget across all tabs and clients.
  let active = 0;
  let starts = [];
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  app.get("/healthz", (req, res) => res.json({ ok: true }));
  app.use("/api", (req, res, next) => {
    if (req.get("Sec-Fetch-Site") === "cross-site")
      return failure(res, 403, "Pyyntö estettiin.");
    next();
  });
  // Julkinen käynnistystieto on erillään käyttäjän tiedoista.
  if (runtime.mode === "firebase" && !quota)
    throw Error("Kiintiöpalvelu puuttuu");
  app.get("/api/config", (_req, res) => res.json(runtime));
  app.use("/api", authenticate(identity, runtime.mode === "firebase"));
  if (quota)
    app.get("/api/me", async (req, res) => {
      try {
        if (req.user.unverified)
          return failure(res, 428, "Vahvista sähköposti.");
        res.json(await quota(req.user.id, undefined, req.user.role));
      } catch (e) {
        quotaError(res, e);
      }
    });

  if (requestDeletion)
    app.post("/api/deletion-request", async (req, res) => {
      await requestDeletion(req.user.id);
      res.sendStatus(202);
    });
  app.use("/api/favorites", (req, res, next) =>
    req.user.role === "guest"
      ? failure(res, 403, "Vierailijan suosikit tallennetaan selaimeen.")
      : next(),
  );
  if (store) app.use("/api/favorites", favoritesRouter(store));
  app.get("/api/recommendations/status", (req, res) => {
    res.json({ configured: Boolean(generate) });
  });
  app.post(
    "/api/recommendations",
    express.json({ limit: "8kb" }),
    async (req, res) => {
      if (!generate)
        return failure(
          res,
          503,
          "Geminiä ei ole määritetty palvelimella. Reseptihaku ja suosikit toimivat edelleen.",
        );
      const input = preferences.safeParse(req.body);
      if (!input.success)
        return failure(
          res,
          400,
          "Kerro ruokatoive ja tarkista kenttien pituudet sekä valmistusaika (1–240 min).",
        );
      const key = req.get("Idempotency-Key");
      if (
        quota &&
        !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(key ?? "")
      )
        return failure(res, 400, "Pyyntötunniste puuttuu tai on virheellinen.");
      if (
        runtime.mode === "firebase" &&
        !(await verifyApp?.(req.get("X-Firebase-AppCheck")))
      )
        return failure(
          res,
          412,
          "Sovelluksen varmennus epäonnistui. Päivitä sivu ja yritä uudelleen.",
        );
      const now = Date.now();
      starts = starts.filter((time) => time > now - 60000);
      if (active >= 2 || starts.length >= 6)
        return failure(
          res,
          429,
          "Liian monta pyyntöä. Odota hetki ja yritä uudelleen.",
        );
      starts.push(now);
      active++;
      const controller = new AbortController();
      let timer;
      res.on("close", () => controller.abort());
      const signal = controller.signal;
      try {
        if (quota) {
          let ticket;
          try {
            ticket = await quota(req.user.id, key.toLowerCase(), req.user.role);
          } catch (e) {
            return quotaError(res, e);
          }
          if (ticket.duplicate)
            return failure(res, 409, "Tämä pyyntö on jo käsitelty.");
          if (ticket.enabled === false)
            return failure(
              res,
              429,
              "Vierailijoiden AI-haut eivät ole käytössä.",
            );
          if (ticket.throttled)
            return failure(res, 429, "Liian monta hakua. Odota minuutti.");
          if (!ticket.reserved && ticket.sharedRemaining === 0)
            return failure(res, 429, "Yhteinen AI-kiintiö on täynnä.");
          if (!ticket.reserved)
            return failure(
              res,
              429,
              "Päivän AI-haut on käytetty. Voit edelleen hakea reseptejä ja käyttää suosikkeja.",
            );
          if (signal.aborted) return;
        }
        timer = setTimeout(() => controller.abort(), timeoutMs);
        // The deadline also covers ADC discovery, before the SDK starts its HTTP call.
        const cancelled = new Promise((_, reject) => {
          signal.addEventListener("abort", () => reject(signal.reason), {
            once: true,
          });
        });
        const text = await Promise.race([
          generate(input.data, signal),
          cancelled,
        ]);
        clearTimeout(timer);
        const ideas = parseIdeas(text);
        if (!ideas)
          return failure(
            res,
            502,
            "Gemini ei palauttanut kolmea kelvollista ruokaideaa. Yritä uudelleen.",
          );
        const lookupSignal = AbortSignal.any([
          signal,
          AbortSignal.timeout(5000),
        ]);
        const recommendations = await Promise.all(
          ideas.map((idea) => matchRecipe(idea, findMeals, lookupSignal)),
        );
        res.json({ recommendations });
      } catch (error) {
        if (!res.destroyed) geminiFailure(res, error, signal);
      } finally {
        clearTimeout(timer);
        active--;
      }
    },
  );
  app.use("/api", (req, res) =>
    res.status(404).json({ error: "Tuntematon rajapinta." }),
  );
  if (staticDir) app.use(express.static(staticDir));
  app.use((error, req, res, next) => {
    if (error.status === 413)
      return failure(res, 413, "Pyyntö on liian pitkä.");
    if (error.status >= 400 && error.status < 500)
      return failure(res, 400, "Tarkista lähetetyt tiedot.");
    failure(res, 500, "Ruokaideoiden hakeminen epäonnistui.");
  });
  return app;
}

function quotaError(res, error) {
  if (error instanceof Denied)
    return failure(res, 403, "Tilin käyttö on estetty.");
  return failure(
    res,
    503,
    "Kiintiötä ei voitu tarkistaa. Yritä myöhemmin uudelleen.",
  );
}
