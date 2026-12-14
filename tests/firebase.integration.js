import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { Firestore } from "@google-cloud/firestore";
import { getAuth } from "firebase-admin/auth";
import { initializeApp } from "firebase-admin/app";
import { chromium, expect } from "@playwright/test";
import { limits, profileId, quotaService, policy } from "../server/firebase.js";
import { createApp } from "../server/app.js";

// Testi ei koskaan käytä oikeaa Firebase-projektia eikä pilven tunnuksia.
const projectId = "demo-recipebox";
const env = {
  NODE_ENV: "test",
  AUTH_MODE: "firebase",
  STORAGE_BACKEND: "firestore",
  GOOGLE_CLOUD_PROJECT: projectId,
  FIRESTORE_DATABASE: "recipebox",
  FIRESTORE_EMULATOR_HOST: "127.0.0.1:8787",
  FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
  FIREBASE_AUTH_DOMAIN: projectId + ".firebaseapp.com",
  FIREBASE_APP_ID: "demo",
  FIREBASE_API_KEY: "demo",
  PORT: "0",
};
Object.assign(process.env, env);
const auth = getAuth(initializeApp({ projectId }));
const db = new Firestore({ projectId, databaseId: "recipebox" });
test.after(() => db.terminate());
async function account(role) {
  const email = randomUUID() + "@example.test",
    password = randomUUID();
  const { uid } = await auth.createUser({ email, password });
  const id = profileId(uid);
  if (role)
    await db
      .collection("recipeboxProfiles")
      .doc(id)
      .create({ role, enabled: true, dailyAiLimit: limits[role] });
  const res = await fetch(
    "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  );
  const { idToken } = await res.json();
  assert.ok(idToken);
  return { email, password, uid, id, token: idToken };
}

let server, url;
async function start() {
  server = spawn(process.execPath, ["server/index.js"], {
    env,
    stdio: ["ignore", "pipe", "inherit"],
  });
  const [data] = await once(server.stdout, "data");
  url = "http://127.0.0.1:" + data.toString().trim().split(" ").at(-1);
}
async function stop() {
  if (!server) return;
  const done = once(server, "exit");
  server.kill();
  await done;
  server = null;
}
function call(user, path = "/api/me", body, owner) {
  return fetch(url + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + user.token,
      "Content-Type": "application/json",
      ...(owner && { "X-RecipeBox-Owner": owner }),
    },
    body: body && JSON.stringify(body),
  });
}
test("Firebase-tilit, käytöstä poisto, peruutus ja palvelimen uudelleenkäynnistys", async (t) => {
  await start();
  t.after(stop);
  const a = await account("owner"),
    b = await account("tester");
  assert.equal((await call(await account())).status, 428);
  assert.equal((await call({ token: "invalid" })).status, 401);
  const [h, p] = a.token.split(".");
  const payload = JSON.parse(Buffer.from(p, "base64url"));
  const wrong =
    h +
    "." +
    Buffer.from(JSON.stringify({ ...payload, aud: "demo-other" })).toString(
      "base64url",
    ) +
    ".";
  assert.equal((await call({ token: wrong })).status, 401);
  const path = "/api/favorites";
  const item = { id: "52771", name: "Penne", image: "" };
  assert.equal((await call(a, path, item, b.id)).status, 403);
  assert.equal((await call(a, path, item, a.id)).status, 200);
  assert.deepEqual((await (await call(b, path)).json()).items, []);
  assert.equal((await (await call(a, "/api/me")).json()).limit, 100);
  const before = await (await call(b)).json();
  assert.equal(before.limit, 25);
  const quota = quotaService(db, 125);
  await quota(b.id, randomUUID());
  await stop();
  await start();
  assert.equal((await (await call(b)).json()).remaining, before.remaining - 1);
  assert.deepEqual((await (await call(a, path)).json()).items, [item]);
  await auth.updateUser(a.uid, { disabled: true });
  assert.equal((await call(a)).status, 403);
  await delay(1200);
  await auth.revokeRefreshTokens(b.uid);
  assert.equal((await call(b)).status, 401);
});

test("25, 100 ja yhteinen 125, rinnakkaiset varaukset sekä uusi vuorokausi", async () => {
  // Nollataan vain testiemulaattorin kaksi erillistä testipäivää.
  await db.collection("recipeboxUsage").doc("2400-03-07").delete();
  await db.collection("recipeboxUsage").doc("2400-03-08").delete();
  let now = new Date(Date.UTC(2400, 2, 7, 9));
  const quota = quotaService(db, policy({ AI_PER_MINUTE: 200 }), () => now);
  const a = await account("owner"),
    b = await account("tester"),
    c = await account("tester");
  for (const user of [a, b]) {
    const limit = user === a ? 100 : 25;
    for (let n = 1; n < limit; n++)
      assert.equal((await quota(user.id, randomUUID())).reserved, true);
    const race = await Promise.all([
      quota(user.id, randomUUID()),
      quota(user.id, randomUUID()),
    ]);
    assert.equal(race.filter((x) => x.reserved).length, 1);
    assert.equal((await quota(user.id)).remaining, 0);
  }
  assert.equal((await quota(c.id, randomUUID())).remaining, 0);
  now.setUTCDate(8);
  const key = randomUUID();
  const attempts = await Promise.all([quota(c.id, key), quota(c.id, key)]);
  assert.equal(attempts.filter((x) => x.duplicate).length, 1);
  assert.equal((await quota(c.id)).remaining, 24);
});

test("Mallivirhe kuluttaa varauksen eikä uusinta käynnistä toista kutsua", async (t) => {
  const user = await account("tester");
  let calls = 0;
  const app = createApp({
    identity: async () => user,
    quota: quotaService(db, 125),
    generate: async () => {
      calls++;
      throw Error();
    },
  });
  const http = app.listen(0, "127.0.0.1");
  await once(http, "listening");
  t.after(() => http.close());
  const key = randomUUID();
  const send = () =>
    fetch("http://127.0.0.1:" + http.address().port + "/api/recommendations", {
      method: "POST",
      headers: { "Idempotency-Key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ craving: "pasta" }),
    });
  assert.equal((await send()).status, 502);
  assert.equal((await send()).status, 409);
  assert.equal(calls, 1);
  assert.equal((await quotaService(db, 125)(user.id)).personalRemaining, 24);
});

test("Kirjautuminen, kentät, istunto, uloskirjautuminen ja tilinvaihto", async (t) => {
  await start();
  t.after(stop);
  const a = await account("owner"),
    b = await account("tester");
  await call(
    a,
    "/api/favorites",
    { id: "52771", name: "Oma testipasta", image: "" },
    a.id,
  );
  const browser = await chromium.launch({
    executablePath: process.env.RECIPEBOX_CHROMIUM_EXECUTABLE || undefined,
  });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.route("https://**", (r) => r.abort());
  await page.goto(url);
  const email = page.getByLabel("Sähköposti", { exact: true }),
    pass = page.getByLabel("Salasana", { exact: true });
  await email.waitFor();
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (process.env.LOGIN_PREVIEW)
      await page.screenshot({
        path: "/tmp/login-" + width + ".png",
        fullPage: true,
      });
  }
  const submit = page.getByRole("button", { name: "Kirjaudu sisään" });
  const alert = page.getByRole("alert");
  await submit.click();
  await expect(alert).toContainText("sähköpostiosoite");
  await email.fill("virhe");
  await submit.click();
  await expect(email).toBeFocused();
  await email.fill(a.email);
  await submit.click();
  await expect(pass).toBeFocused();
  await page.getByRole("button", { name: "Näytä salasana" }).click();
  await expect(pass).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Piilota salasana" }).click();
  await pass.fill("wrong-password");
  await pass.press("Enter");
  await expect(alert).toContainText("epäonnistui");
  await pass.fill(a.password);
  await pass.press("Enter");
  await expect(page.getByText("Omistaja", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: /Suosikit/ }).click();
  await expect(page.getByText("Oma testipasta", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Oma testipasta", { exact: true })).toBeVisible();
  await page.getByText("Kirjaudu ulos").click();
  await expect(email).toBeVisible();
  await email.fill(b.email);
  await pass.fill(b.password);
  await submit.click();
  await expect(page.getByText("Testikäyttäjä", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: /Suosikit/ }).click();
  await expect(page.getByText("Ei vielä suosikkeja")).toBeVisible();
  await expect(page.getByText("Oma testipasta")).toHaveCount(0);
});

test("Uusien tilien ja vaihtuvien vierastunnusten yhteinen raja suojaa omistajaa", async () => {
  const now = new Date("2401-04-04T12:00:00Z");
  await db.collection("recipeboxUsage").doc("2401-04-04").delete();
  assert.throws(() => policy({ AI_GUEST_DAILY_LIMIT: 11 }));
  const guest = profileId(randomUUID());
  const reserve = quotaService(
    db,
    policy({
      AI_SHARED_DAILY_LIMIT: 2,
      ALLOW_GUEST_AI: "true",
      AI_PER_MINUTE: 2,
    }),
    () => now,
  );
  const disabled = quotaService(db, 125, () => now);
  assert.equal((await disabled(guest, randomUUID(), "guest")).remaining, 0);
  const owner = await account("owner");
  const user = await account("user");
  assert.equal((await reserve(guest, randomUUID(), "guest")).limit, 10);
  assert.ok((await reserve(user.id, randomUUID(), "user")).reserved);
  assert.equal(
    (await reserve(profileId(randomUUID()), randomUUID(), "guest"))
      .sharedRemaining,
    0,
  );
  assert.equal(
    (await reserve((await account("user")).id, randomUUID(), "user"))
      .personalRemaining,
    25,
  );
  assert.equal(
    (await reserve(owner.id, randomUUID(), "owner")).throttled,
    true,
  );
  now.setMinutes(now.getMinutes() + 2);
  assert.equal((await reserve(owner.id, randomUUID(), "owner")).remaining, 99);
});

test("Rekisteröinti, vahvistus, Google-linkitys ja anonyymi istunto", async (t) => {
  await start();
  t.after(stop);
  const browser = await chromium.launch({
    executablePath: process.env.RECIPEBOX_CHROMIUM_EXECUTABLE || undefined,
  });
  t.after(() => browser.close());
  const page = await browser.newPage({
    ignoreHTTPSErrors: process.env.EMULATOR_PROXY_TLS === "true",
    viewport: { width: 390, height: 844 },
  });
  page.setDefaultTimeout(9000);
  await page.goto(url);
  await page.context().route("https://www.themealdb.com/**", (r) => r.abort());
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Jatka vierailijana");
  await expect(page.getByText("Vierailija", { exact: true })).toBeVisible();
  assert.equal(
    await page.evaluate(async () => (await fetch("/api/favorites")).status),
    401,
  );
  await page.evaluate(() =>
    localStorage.setItem(
      "recipebox.guest.favorites",
      JSON.stringify([{ id: "52771", name: "Vieraspasta", image: "" }]),
    ),
  );
  await page.reload();
  await page.getByRole("link", { name: /Suosikit/ }).click();
  await expect(page.getByText("Vieraspasta", { exact: true })).toBeVisible();
  await click("Kirjaudu ulos");
  const email = randomUUID() + "@example.test",
    password = randomUUID();
  await click("Luo tili");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await click("Luo tili");
  await expect(
    page.getByText("Vahvista sähköposti", { exact: true }),
  ).toBeVisible();
  const user = await auth.getUserByEmail(email);
  const ref = db.collection("recipeboxProfiles").doc(profileId(user.uid));
  assert.equal((await ref.get()).exists, false);
  await auth.updateUser(user.uid, { emailVerified: true });
  await click("Tarkista vahvistus");
  await expect(page.getByText("Käyttäjä", { exact: true })).toBeVisible();
  assert.equal((await ref.get()).get("role"), "user");
  await page.getByText("Yhdistä Google-tili", { exact: true }).click();
  await page.locator("[name=secret]").fill(password);
  const popupPromise = page.waitForEvent("popup");
  await click("Vahvista ja yhdistä");
  const popup = await popupPromise;
  popup.setDefaultTimeout(15000);
  await popup.waitForLoadState("load");
  await popup.locator("#add-account-button").click();
  await popup.locator("#autogen-button").click();
  const googleEmail = await popup.locator("#email-input").inputValue();
  await popup.locator("#sign-in").click();
  await expect(page.getByText("Google ja sähköposti yhdistetty")).toBeVisible({
    timeout: 12000,
  });
  assert.equal((await auth.getUser(user.uid)).providerData.length, 2);
  await click("Kirjaudu ulos");
  const next = page.waitForEvent("popup");
  await click("Jatka Google-tilillä");
  const google = await next;
  await google.waitForLoadState("load");
  await google.getByText(googleEmail, { exact: true }).click();
  await expect(page.getByText("Käyttäjä", { exact: true })).toBeVisible({
    timeout: 12000,
  });
  await page.getByText("Tietosuoja ja tietojen poisto").click();
  page.once("dialog", (d) => d.accept());
  await click("Pyydä tietojeni poistamista");
  await expect(page.getByText(/Pyyntö tallennettu/)).toBeVisible();
  assert.ok(
    (
      await db
        .collection("recipeboxDeletionRequests")
        .doc(profileId(user.uid))
        .get()
    ).exists,
  );
});

test("Google-tilille lisätään salasana saman UID:n alle ja pyydetään palautus", async (t) => {
  await start();
  t.after(stop);
  const browser = await chromium.launch({
    executablePath: process.env.RECIPEBOX_CHROMIUM_EXECUTABLE || undefined,
  });
  t.after(() => browser.close());
  const page = await browser.newPage({
    ignoreHTTPSErrors: process.env.EMULATOR_PROXY_TLS === "true",
  });
  page.setDefaultTimeout(20000);
  await page.context().route("https://www.themealdb.com/**", (r) => r.abort());
  await page.goto(url);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const popup = page.waitForEvent("popup");
  await click("Jatka Google-tilillä");
  const google = await popup;
  await google.waitForLoadState("load");
  await google.locator("#add-account-button").click();
  await google.locator("#autogen-button").click();
  const email = await google.locator("#email-input").inputValue();
  await google.locator("#sign-in").click();
  await page.getByText("Lisää salasanakirjautuminen").click();
  const { uid } = await auth.getUserByEmail(email);
  await page.locator("[name=secret]").fill(randomUUID());
  const reauth = page.waitForEvent("popup");
  await click("Vahvista ja yhdistä");
  const confirmation = await reauth;
  await confirmation.waitForLoadState("load");
  await confirmation.getByText(email, { exact: true }).click();
  await expect(page.getByText("Google ja sähköposti yhdistetty")).toBeVisible({
    timeout: 15000,
  });
  assert.equal((await auth.getUser(uid)).providerData.length, 2);
  await click("Kirjaudu ulos");
  await click("Unohditko salasanan?");
  await page.locator("#email").fill(email);
  await click("Palauta salasana");
  await expect(page.getByText(/Jos tili löytyy/)).toBeVisible();
  const data = await (
    await fetch(
      "http://127.0.0.1:9099/emulator/v1/projects/demo-recipebox/oobCodes",
    )
  ).json();
  assert.ok(
    data.oobCodes.some(
      (c) => c.email === email && c.requestType === "PASSWORD_RESET",
    ),
  );
});
