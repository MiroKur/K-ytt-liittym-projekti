import { createApp } from "./app.js";
import { createGenerator } from "./gemini.js";

createApp({ generate: createGenerator(process.env) }).listen(
  3001,
  "127.0.0.1",
  () => {
    console.log("RecipeBox API http://127.0.0.1:3001");
  },
);
