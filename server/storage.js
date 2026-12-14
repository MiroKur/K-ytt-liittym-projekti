import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { Firestore } from "@google-cloud/firestore";
import { iapIdentity, localIdentity } from "./auth.js";

export function sqliteStore(file = "data/recipebox.sqlite3") {
  mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS favorites (
      owner TEXT NOT NULL, id TEXT NOT NULL, name TEXT NOT NULL, image TEXT NOT NULL,
      PRIMARY KEY (owner, id)
    );
    CREATE TABLE IF NOT EXISTS imports (
      owner TEXT NOT NULL, digest TEXT NOT NULL, PRIMARY KEY (owner, digest)
    );
  `);
  const list = db.prepare(
    "SELECT id, name, image FROM favorites WHERE owner = ? ORDER BY id",
  );
  const save = db.prepare(
    "INSERT INTO favorites VALUES (?, ?, ?, ?) ON CONFLICT(owner,id) DO NOTHING",
  );
  const remove = db.prepare("DELETE FROM favorites WHERE owner = ? AND id = ?");
  const imported = db.prepare(
    "SELECT 1 FROM imports WHERE owner = ? AND digest = ?",
  );
  const record = db.prepare("INSERT INTO imports VALUES (?, ?)");
  return {
    list: (owner) => list.all(owner),
    remove: (owner, id) => remove.run(owner, id),
    imported: (owner, digest) => Boolean(imported.get(owner, digest)),
    save(owner, items, digest) {
      db.exec("BEGIN IMMEDIATE");
      try {
        if (!digest || !imported.get(owner, digest)) {
          for (const item of items)
            save.run(owner, item.id, item.name, item.image);
          if (digest) record.run(owner, digest);
        }
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
    close: () => db.close(),
  };
}

export function firestoreStore(options) {
  const db = new Firestore(options);
  const collection = (owner, name) =>
    db.collection("recipeboxUsers").doc(owner).collection(name);
  const favorites = (owner) => collection(owner, "favorites");
  const receipt = (owner, digest) => collection(owner, "imports").doc(digest);
  return {
    async list(owner) {
      const snapshot = await favorites(owner).get();
      return snapshot.docs.map((doc) => ({
        id: doc.id,
        name: doc.get("name"),
        image: doc.get("image"),
      }));
    },
    remove: (owner, id) => favorites(owner).doc(id).delete(),
    imported: async (owner, digest) =>
      (await receipt(owner, digest).get()).exists,
    async save(owner, items, digest) {
      await db.runTransaction(async (tx) => {
        if (digest && (await tx.get(receipt(owner, digest))).exists) return;
        const refs = items.map((item) => favorites(owner).doc(item.id));
        const snapshots = await tx.getAll(...refs);
        snapshots.forEach((snap, i) => {
          if (!snap.exists) tx.create(refs[i], items[i]);
        });
        if (digest) tx.create(receipt(owner, digest), { imported: true });
      });
    },
    close: () => db.terminate(),
  };
}

export function configure(env) {
  const backend = env.STORAGE_BACKEND ?? "sqlite";
  if (env.K_SERVICE && (backend !== "firestore" || env.FIRESTORE_EMULATOR_HOST))
    throw new Error("Cloud Run vaatii Firestore-tietokannan.");
  if (backend === "sqlite")
    return { store: sqliteStore(), identity: localIdentity };
  if (backend !== "firestore") throw new Error("Tuntematon STORAGE_BACKEND");
  if (!env.GOOGLE_CLOUD_PROJECT?.trim())
    throw new Error("GOOGLE_CLOUD_PROJECT puuttuu");
  const identity = iapIdentity(env.IAP_AUDIENCE);
  return {
    identity,
    store: firestoreStore({
      projectId: env.GOOGLE_CLOUD_PROJECT.trim(),
      databaseId: env.FIRESTORE_DATABASE || "(default)",
    }),
  };
}
