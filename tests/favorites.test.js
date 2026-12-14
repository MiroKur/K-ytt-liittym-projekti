import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { generateKeyPair, SignJWT } from "jose";
import { createApp } from "../server/app.js";
import { iapIdentity } from "../server/auth.js";
import { configure, sqliteStore } from "../server/storage.js";

const meal = { id: "52771", name: "Spicy Arrabiata Penne", image: "" };
const audience = "/projects/123/locations/europe-north1/services/recipebox";
const issuer = "https://cloud.google.com/iap";
const keys = await generateKeyPair("ES256");
async function token(subject, overrides = {}, key = keys.privateKey) {
  return new SignJWT({
    sub: subject,
    iss: issuer,
    aud: audience,
    exp: Math.floor(Date.now() / 1000) + 600,
    ...overrides,
  })
    .setProtectedHeader({ alg: "ES256" })
    .setIssuedAt()
    .sign(key);
}
async function setup(t) {
  const store = sqliteStore(":memory:");
  const server = createApp({
    store,
    identity: iapIdentity(audience, keys.publicKey),
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
    store.close();
  });
  return (jwt, method = "GET", path = "/api/favorites", owner, body) =>
    fetch("http://127.0.0.1:" + server.address().port + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Authenticated-User-Email": "spoof@example.invalid",
        ...(jwt && { "X-Goog-IAP-JWT-Assertion": jwt }),
        ...(owner && { "X-RecipeBox-Owner": owner }),
      },
      body: body && JSON.stringify(body),
    });
}

test("IAP tarkistetaan kaikilla API-reiteillä, healthz toimii ilman tunnistetta", async (t) => {
  const call = await setup(t);
  const other = await generateKeyPair("ES256");
  for (const jwt of [
    null,
    "invalid",
    await token("A", { aud: "wrong" }),
    await token("A", { iss: "wrong" }),
    await token("A", { exp: 1 }),
    await token("A", {}, other.privateKey),
  ]) {
    assert.equal((await call(jwt)).status, 401);
  }
  for (const [method, path] of [
    ["POST", "/api/favorites"],
    ["POST", "/api/favorites/import"],
    ["DELETE", "/api/favorites/1"],
    ["POST", "/api/recommendations"],
  ]) {
    assert.equal((await call(null, method, path)).status, 401);
  }
  assert.equal((await call(null, "GET", "/healthz")).status, 200);
});

test("käyttäjä voi käsitellä vain omia suosikkejaan, tuonti ei palauta poistettua reseptiä", async (t) => {
  const call = await setup(t);
  const a = await token("A"),
    b = await token("B");
  const read = async (jwt) => (await call(jwt)).json();
  const { owner } = await read(a);
  const other = (await read(b)).owner;
  assert.notEqual(owner, other);
  const path = "/api/favorites";
  for (const bad of [
    { ...meal, owner: other },
    { ...meal, id: "../23" },
    { ...meal, name: "  " },
    { ...meal, name: "a".repeat(301) },
    { ...meal, image: "https://example.com/pixel" },
    {},
  ])
    assert.equal((await call(a, "POST", path, owner, bad)).status, 400);
  assert.equal((await call(a, "DELETE", path + "/bad", owner)).status, 400);
  for (let i = 0; i < 2; i++)
    assert.equal((await call(a, "POST", path, owner, meal)).status, 200);
  assert.deepEqual((await read(b)).items, []);
  assert.equal(
    (await call(b, "DELETE", path + "/" + meal.id, owner)).status,
    403,
  );
  assert.equal(
    (await call(b, "DELETE", path + "/" + meal.id, other)).status,
    204,
  );
  assert.deepEqual((await read(a)).items, [meal]);
  const backup = {
    items: [meal, meal, { ...meal, id: "999" }],
    digest: "a".repeat(64),
  };
  assert.equal(
    (
      await call(a, "POST", path + "/import", owner, {
        ...backup,
        items: [{ ...meal, id: "900" }, {}],
      })
    ).status,
    400,
  );
  assert.equal(
    (await call(a, "POST", path + "/import", owner, backup)).status,
    204,
  );
  assert.equal((await read(a)).items.length, 2);
  assert.equal((await call(a, "DELETE", path + "/999", owner)).status, 204);
  await call(a, "POST", path + "/import", owner, backup);
  assert.deepEqual((await read(a)).items, [meal]);
  assert.equal(
    (await (await call(b, "GET", path + "?backup=" + backup.digest)).json())
      .imported,
    false,
  );
});

test("Cloud Run ei käynnisty paikallisella kannalla, emulaattorilla tai ilman IAP-yleisöä", () => {
  for (const env of [
    {},
    { STORAGE_BACKEND: "sqlite" },
    { STORAGE_BACKEND: "other" },
    { STORAGE_BACKEND: "firestore", GOOGLE_CLOUD_PROJECT: "demo" },
    {
      STORAGE_BACKEND: "firestore",
      FIRESTORE_EMULATOR_HOST: "localhost:8787",
      GOOGLE_CLOUD_PROJECT: "demo",
      IAP_AUDIENCE: audience,
    },
  ])
    assert.throws(() => configure({ ...env, K_SERVICE: "test" }));
});

test("SQLite säilyy Node-palvelimen oikean uudelleenkäynnistyksen yli", async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), "recipebox-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  let child;
  async function start() {
    child = spawn(process.execPath, [join(process.cwd(), "server/index.js")], {
      cwd,
      env: { PORT: "0", STORAGE_BACKEND: "sqlite" },
    });
    const [output] = await once(child.stdout, "data");
    return (
      "http://127.0.0.1:" +
      output.toString().trim().split(" ").at(-1) +
      "/api/favorites"
    );
  }
  async function stop() {
    const done = once(child, "exit");
    child.kill("SIGTERM");
    await done;
  }
  try {
    let url = await start();
    const res = await fetch(url);
    const cookie = res.headers.get("set-cookie").split(";")[0];
    const { owner } = await res.json();
    assert.equal(
      (
        await fetch(url, {
          method: "POST",
          headers: {
            cookie,
            "X-RecipeBox-Owner": owner,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(meal),
        })
      ).status,
      200,
    );
    await stop();
    url = await start();
    assert.deepEqual(
      (await (await fetch(url, { headers: { cookie } })).json()).items,
      [meal],
    );
    assert.deepEqual((await (await fetch(url)).json()).items, []);
  } finally {
    if (child?.exitCode === null && !child.killed) await stop();
  }
});
