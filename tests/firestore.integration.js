import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { firestoreStore } from "../server/storage.js";

test("Firestore-emulaattori säilyttää käyttäjärajat, tuonnin ja poistot", async (t) => {
  assert.match(
    process.env.FIRESTORE_EMULATOR_HOST || "",
    /^(127\.0\.0\.1|localhost):\d+$/,
  );
  const opts = { projectId: "demo-recipebox", databaseId: "recipebox" };
  const a = randomUUID(),
    b = randomUUID(),
    digest = "c".repeat(64);
  let store = firestoreStore(opts);
  t.after(() => store.close());
  const meal = { id: "52771", name: "Penne", image: "" };
  await store.save(a, [meal]);
  await store.save(a, [meal]);
  await store.save(b, [{ ...meal, name: "B" }]);
  await store.save(a, [meal, { ...meal, id: "52772" }], digest);
  await store.close();
  store = firestoreStore(opts);
  assert.equal((await store.list(a)).length, 2);
  assert.equal(await store.imported(a, digest), true);
  assert.equal(await store.imported(b, digest), false);
  await store.remove(a, meal.id);
  await store.save(a, [meal], digest);
  assert.deepEqual(
    (await store.list(a)).map((m) => m.id),
    ["52772"],
  );
  assert.deepEqual(await store.list(b), [{ ...meal, name: "B" }]);
});
