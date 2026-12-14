import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../server/app.js";
import { createGenerator } from "../server/gemini.js";

const ideas = [
  {
    title: "Tulinen pasta",
    reason: "Chili tuo toivomaasi potkua.",
    search: "Spicy Arrabiata Penne",
  },
  {
    title: "Kasviskeitto",
    reason: "Saat porkkanat käytettyä.",
    search: "Carrot soup",
  },
  {
    title: "Papupata",
    reason: "Pavut kypsyvät nopeasti.",
    search: "Bean stew",
  },
];
const text = JSON.stringify({ ideas });
const valid = {
  craving: "  lämmintä  ",
  minutes: 30,
  ingredients: "porkkana, pavut, chili",
  diet: "kasvis",
  wishes: "mieto",
};

async function api(t, options) {
  const server = createApp({
    identity: () => ({ id: "test" }),
    findMeals: async () => [],
    ...options,
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const url =
    "http://127.0.0.1:" + server.address().port + "/api/recommendations";
  const post = (body = valid) =>
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
  return { post, status: () => fetch(url + "/status") };
}

test("Vertex-asiakas saa projektin, sijainnin ja kolmen idean skeeman ilman API-avainta", async () => {
  const signal = new AbortController().signal;
  class MockClient {
    constructor(options) {
      assert.equal(options.vertexai, true);
      assert.equal(options.project, "local-test");
      assert.equal(options.location, "global");
      assert.equal(options.apiKey, undefined);
    }
    models = {
      async generateContent({ model, contents, config }) {
        assert.equal(model, "mock-model");
        assert.deepEqual(JSON.parse(contents), valid);
        assert.equal(config.abortSignal, signal);
        assert.equal(config.responseMimeType, "application/json");
        const schema = config.responseJsonSchema.properties.ideas;
        assert.equal(schema.minItems, 3);
        assert.equal(schema.maxItems, 3);
        assert.deepEqual(schema.items.required, ["title", "reason", "search"]);
        return { text };
      },
    };
  }
  const generate = createGenerator(
    { GOOGLE_CLOUD_PROJECT: "local-test", GEMINI_MODEL: "mock-model" },
    MockClient,
  );
  assert.equal(await generate(valid, signal), text);
});

test("kolme perusteltua ideaa, vain TheMealDB:n vahvistama resepti linkitetään", async (t) => {
  const { post } = await api(t, {
    generate: async (input) => {
      assert.deepEqual(input, { ...valid, craving: "lämmintä" });
      return text;
    },
    findMeals: async (name) => {
      if (name === "Bean stew") throw new Error("offline");
      return [
        { id: "123", name: "Other dish" },
        { id: "52771", name: "Spicy Arrabiata Penne" },
      ];
    },
  });
  const result = await post();
  assert.equal(result.status, 200);
  const { recommendations } = await result.json();
  assert.deepEqual(
    recommendations.map((i) => i.reason),
    ideas.map((i) => i.reason),
  );
  assert.deepEqual(
    recommendations.map((i) => i.recipe),
    [{ id: "52771", name: "Spicy Arrabiata Penne" }, null, null],
  );
  assert.equal(recommendations[2].lookupFailed, true);
});

test("tyhjät, vääräntyyppiset ja liian pitkät arvot hylätään ennen mallikutsua", async (t) => {
  const generate = t.mock.fn();
  const { post } = await api(t, { generate });
  for (const body of [
    {},
    "{",
    { craving: "  " },
    { craving: 1 },
    { ...valid, minutes: -1 },
    { ...valid, minutes: 241 },
    { ...valid, diet: "x".repeat(81) },
    { ...valid, ingredients: ["sipuli"] },
    { ...valid, wishes: "x".repeat(301) },
    { ...valid, model: "other" },
  ]) {
    assert.equal((await post(body)).status, 400);
  }
  assert.equal((await post({ craving: "x".repeat(9000) })).status, 413);
  assert.equal(generate.mock.callCount(), 0);
});

test("puuttuva projekti näkyy tilakyselyssä ja estää mallikutsun", async (t) => {
  const { post, status } = await api(t, {
    generate: createGenerator({ GOOGLE_CLOUD_PROJECT: " " }),
  });
  assert.deepEqual(await (await status()).json(), { configured: false });
  assert.equal((await post()).status, 503);
});

for (const [status, expected, message] of [
  [429, 429, /kutsuraja/],
  [500, 502, /häiriö/],
  [403, 503, /käyttöoikeudet/],
  [504, 504, /ajoissa/],
]) {
  test(
    "Gemini " + status + " käsitellään paljastamatta taustavirhettä",
    async (t) => {
      const { post } = await api(t, {
        generate: async () => {
          throw Object.assign(new Error("secret"), { status });
        },
      });
      const res = await post();
      assert.equal(res.status, expected);
      const { error } = await res.json();
      assert.match(error, message);
      assert.doesNotMatch(error, /secret/);
    },
  );
}

test("aikaraja keskeyttää hitaaksi jääneen pyynnön", async (t) => {
  let signal;
  const { post } = await api(t, {
    timeoutMs: 20,
    generate: (_, abortSignal) => {
      signal = abortSignal;
      return new Promise(() => {});
    },
  });
  assert.equal((await post()).status, 504);
  assert.equal(signal.aborted, true);
});

test("virheellinen JSON, puuttuvat kentät, duplikaatit ja mallin omat tunnisteet hylätään", async (t) => {
  let answer;
  const findMeals = t.mock.fn();
  const { post } = await api(t, { generate: async () => answer, findMeals });
  for (answer of [
    "{",
    "",
    '{"ideas":[]}',
    text.replace("Tulinen pasta", "Papupata"),
    text.replace('"reason"', '"missing"'),
    text.replace('"search":', '"id":"123","search":'),
  ]) {
    assert.equal((await post()).status, 502);
  }
  assert.equal(findMeals.mock.callCount(), 0);
});

test("vain kaksi samanaikaista ja kuusi kutsua minuutissa", async (t) => {
  const gate = Promise.withResolvers();
  const ready = Promise.withResolvers();
  let calls = 0;
  const { post } = await api(t, {
    generate: async () => {
      if (++calls === 2) ready.resolve();
      await gate.promise;
      return text;
    },
  });
  const pending = [post(), post()];
  await ready.promise;
  assert.equal((await post()).status, 429);
  gate.resolve();
  await Promise.all(pending);
  for (let i = 0; i < 4; i++) assert.equal((await post()).status, 200);
  assert.equal((await post()).status, 429);
  assert.equal(calls, 6);
});
