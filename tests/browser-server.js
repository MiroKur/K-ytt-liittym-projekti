import { createServer } from "vite";
import { createApp } from "../server/app.js";
import { sqliteStore } from "../server/storage.js";
import { localIdentity } from "../server/auth.js";

// Each Playwright context receives a separate local cookie. Never access a developer's database or Gemini.
const app = createApp({
  store: sqliteStore(":memory:"),
  identity: localIdentity,
});
const vite = await createServer({
  server: { middlewareMode: true, hmr: false },
});
app.use(vite.middlewares);
app.listen(5174, "127.0.0.1");
