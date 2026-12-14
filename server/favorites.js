import express from "express";
import { z } from "zod";

const id = z.string().regex(/^[1-9]\d{0,15}$/);
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const favorite = z.strictObject({
  id,
  name: z.string().trim().min(1).max(300),
  image: z
    .string()
    .max(512)
    .refine(
      (value) =>
        !value ||
        /^https:\/\/(www\.)?themealdb\.com\/images\/media\/meals\/[a-zA-Z0-9._/-]+$/.test(
          value,
        ),
    )
    .default(""),
});
const backup = z.strictObject({
  items: z.array(favorite).min(1).max(400),
  digest,
});

export function favoritesRouter(store) {
  const router = express.Router();
  router.use((req, res, next) => {
    // Bind writes to the account that loaded the view, even after an IAP account switch.
    if (req.method !== "GET" && req.get("X-RecipeBox-Owner") !== req.user.id)
      return res
        .status(403)
        .json({
          error: "Istunto on vaihtunut. Päivitä sivu ennen tallennusta.",
        });
    next();
  });
  router.get("/", async (req, res) => {
    const { id: owner, google } = req.user;
    const token = req.query.backup;
    if (token !== undefined && !digest.safeParse(token).success)
      return res.status(400).json({ error: "Virheellinen tuontitunniste." });
    const imported = token ? await store.imported(owner, token) : false;
    res.json({ owner, google, imported, items: await store.list(owner) });
  });
  router.post("/", express.json({ limit: "4kb" }), async (req, res) => {
    const parsed = favorite.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({ error: "Tarkista reseptin tiedot." });
    await store.save(req.user.id, [parsed.data]);
    res.json(parsed.data);
  });
  router.post("/import", express.json({ limit: "512kb" }), async (req, res) => {
    const parsed = backup.safeParse(req.body);
    if (!parsed.success)
      return res
        .status(400)
        .json({
          error:
            "Tarkista varmuuskopio. Voit tuoda enintään 400 reseptiä kerralla.",
        });
    const items = [
      ...new Map(parsed.data.items.map((item) => [item.id, item])).values(),
    ];
    await store.save(req.user.id, items, parsed.data.digest);
    res.sendStatus(204);
  });
  router.delete("/:id", async (req, res) => {
    if (!id.safeParse(req.params.id).success)
      return res.status(400).json({ error: "Virheellinen reseptitunniste." });
    await store.remove(req.user.id, req.params.id);
    res.sendStatus(204);
  });
  router.use((error, req, res, next) => {
    if (error.status === 413 || error.status === 400) return next(error);
    res
      .status(503)
      .json({ error: "Suosikkipalvelu ei vastaa. Yritä myöhemmin uudelleen." });
  });
  return router;
}
