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
  app.use("/api", authenticate(identity));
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
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      res.on("close", () => controller.abort());
      const signal = controller.signal;
      try {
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
