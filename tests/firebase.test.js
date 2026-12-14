import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import {
  firebaseIdentity,
  appVerifier,
  approved,
  dayKey,
  Denied,
  settings,
} from "../server/firebase.js";
import { configure } from "../server/storage.js";
import { createApp } from "../server/app.js";

test("Helsingin vuorokausi vaihtuu kesällä ja talvella", () => {
  for (const boundary of ["2026-07-10T21:00:00Z", "2026-12-10T22:00:00Z"]) {
    assert.match(dayKey(new Date(boundary)), /-11$/);
    assert.match(dayKey(new Date(Date.parse(boundary) - 1)), /-10$/);
  }
});
test("Tuotanto sulkeutuu puutteellisilla asetuksilla tai emulaattorilla", () => {
  const env = {
    AUTH_MODE: "firebase",
    NODE_ENV: "production",
    GOOGLE_CLOUD_PROJECT: "recipebox-517714",
    STORAGE_BACKEND: "firestore",
    FIRESTORE_DATABASE: "recipebox",
    FIREBASE_APP_ID: "app",
    FIREBASE_AUTH_DOMAIN: "recipebox-517714.firebaseapp.com",
    FIREBASE_API_KEY: "public-test",
  };
  for (const delta of [
    { AUTH_MODE: "local" },
    { AUTH_MODE: undefined },
    { FIREBASE_API_KEY: "" },
    { FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099" },
    { FIRESTORE_EMULATOR_HOST: "127.0.0.1:8787" },
    { AI_GLOBAL_DAILY_LIMIT: "0" },
    { FIRESTORE_DATABASE: "(default)" },
  ])
    assert.throws(() => configure({ ...env, ...delta }));
  assert.deepEqual(
    Object.keys(settings({ ...env, SECRET: "test" }).config).sort(),
    ["apiKey", "appId", "authDomain", "projectId"],
  );
});
test("Profiili on hyväksyttävä ja päivärajat tarkistetaan palvelimella", () => {
  const ok = { role: "tester", enabled: true, dailyAiLimit: 25 };
  for (const p of [
    undefined,
    {},
    { ...ok, enabled: false },
    { ...ok, role: "admin" },
    { ...ok, dailyAiLimit: 100 },
    { ...ok, expiresAt: { toMillis: () => 0 } },
  ])
    assert.throws(() => approved(p), Denied);
  assert.equal(approved(ok).role, "tester");
});
test("API vaatii Admin SDK:n hyväksynnän, peruutustarkistuksen ja hyväksytyn profiilin", async (t) => {
  let profile;
  const identity = firebaseIdentity(
    {
      async verifyIdToken(token, revoked) {
        assert.equal(revoked, true);
        if (token !== "valid")
          throw Object.assign(Error("salainen"), { code: "auth/" + token });
        return { uid: "account", firebase: { sign_in_provider: "password" } };
      },
    },
    {
      collection: () => ({
        doc: () => ({ get: async () => ({ data: () => profile }) }),
      }),
    },
  );
  let calls = 0;
  const app = createApp({
    identity,
    runtime: { mode: "firebase" },
    quota: async () => ({ reserved: false }),
    verifyApp: async () => true,
    generate: async () => calls++,
  });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const call = (
    token,
    path = "/api/me",
    body,
    method = body ? "POST" : "GET",
  ) =>
    fetch("http://127.0.0.1:" + server.address().port + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": randomUUID(),
        ...(token && { Authorization: "Bearer " + token }),
      },
      body: body && JSON.stringify(body),
    });
  for (const [method, path] of [
    ["GET", "/api/me"],
    ["GET", "/api/favorites"],
    ["POST", "/api/favorites"],
    ["DELETE", "/api/favorites/1"],
    ["POST", "/api/favorites/import"],
    ["GET", "/api/recommendations/status"],
    ["POST", "/api/recommendations"],
  ])
    assert.equal((await call(null, path, null, method)).status, 401);
  for (const token of [
    "id-token-expired",
    "forged",
    "wrong-project",
    "id-token-revoked",
  ]) {
    const res = await call(token);
    assert.equal(res.status, 401);
    assert.doesNotMatch(await res.text(), /salainen/);
  }
  assert.equal((await call("user-disabled")).status, 403);
  assert.equal((await call("valid")).status, 428);
  profile = { enabled: true, role: "tester", dailyAiLimit: 25 };
  for (const extra of [
    { uid: "other" },
    { role: "owner" },
    { dailyAiLimit: 101 },
  ])
    assert.equal(
      (
        await call("valid", "/api/recommendations", {
          craving: "pasta",
          ...extra,
        })
      ).status,
      400,
    );
  assert.equal(
    (await call("valid", "/api/recommendations", { craving: "pasta" })).status,
    429,
  );
  assert.equal(calls, 0);
});

test("Sovelluksen tunniste tarkistetaan ennen maksullista varausta", async (t) => {
  let reserved = 0;
  const verifyApp = appVerifier(
    {
      verifyToken: async (token) => {
        if (token === "invalid") throw Error();
        return { appId: token };
      },
    },
    "app",
  );
  const app = createApp({
    identity: async () => ({ role: "user", id: "u" }),
    runtime: { mode: "firebase" },
    verifyApp,
    quota: async () => {
      reserved++;
      return { sharedRemaining: 0, personalRemaining: 25 };
    },
    generate: async () => assert.fail(),
  });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const send = (token) =>
    fetch(
      "http://127.0.0.1:" + server.address().port + "/api/recommendations",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": randomUUID(),
          "X-Firebase-AppCheck": token,
        },
        body: JSON.stringify({ craving: "pasta" }),
      },
    );
  for (const token of ["", "invalid", "other"])
    assert.equal((await send(token)).status, 412);
  assert.equal(reserved, 0);
  const res = await send("app");
  assert.equal(res.status, 429);
  assert.match((await res.json()).error, /Yhteinen/);
  assert.equal(reserved, 1);
});

test("Rooliväitteet, vieraan suosikkipyyntö ja varmentamaton tili", async (t) => {
  let claims = {
    uid: "id",
    role: "owner",
    firebase: { sign_in_provider: "anonymous" },
  };
  const identity = firebaseIdentity(
    { verifyIdToken: async () => claims },
    {
      collection: () => ({
        doc: () => ({
          get: async () => ({ data: () => undefined }),
          create: async (p) => assert.equal(p.role, "user"),
        }),
      }),
    },
  );
  const req = { get: () => "Bearer test" };
  assert.equal((await identity(req)).role, "guest");
  const app = createApp({
    identity,
    runtime: { mode: "firebase" },
    quota: async () => ({}),
  });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port + "/api/favorites";
  assert.equal(
    (await fetch(url, { headers: { Authorization: "Bearer test" } })).status,
    403,
  );
  claims.firebase.sign_in_provider = "password";
  await assert.rejects(identity(req), Denied);
  claims.email_verified = true;
  assert.equal((await identity(req)).role, "user");
});
