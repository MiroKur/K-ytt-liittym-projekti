import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { createGenerator } from "./gemini.js";
import { configure } from "./storage.js";

const services = configure(process.env);
const app = createApp({
  ...services,
  generate: services.runtime.emulator ? null : createGenerator(process.env),
  staticDir: fileURLToPath(new URL("../dist/", import.meta.url)),
});
const port = Number(process.env.PORT || 3001);
const server = app.listen(port, "0.0.0.0", () => {
  console.log("RecipeBox portti", server.address().port);
});
process.once("SIGTERM", () => server.close(() => services.store.close()));
