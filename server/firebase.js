import { createHash } from "node:crypto";
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

export const limits = Object.freeze({ owner: 100, tester: 25 });
export const profileId = (uid) =>
  createHash("sha256")
    .update("firebase:" + uid)
    .digest("hex");
export const dayKey = (date = new Date()) =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Helsinki",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);

// Selain saa vain Web SDK:n julkiset asetukset. Emulaattorit hyväksytään yhdessä
// erillisessä paikallisessa demoprojektissa, koska niiden tokenit ovat allekirjoittamattomia.
export function settings(env) {
  const projectId = env.GOOGLE_CLOUD_PROJECT;
  const emulator = env.FIREBASE_AUTH_EMULATOR_HOST;
  if (emulator || env.FIRESTORE_EMULATOR_HOST) {
    if (
      env.K_SERVICE ||
      env.NODE_ENV !== "test" ||
      projectId !== "demo-recipebox" ||
      emulator !== "127.0.0.1:9099" ||
      env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8787"
    )
      throw Error("Virheellinen emulaattoriympäristö");
  } else if (projectId !== "recipebox-517714")
    throw Error("Virheellinen Firebase-projekti");
  const config = {
    projectId,
    apiKey: env.FIREBASE_API_KEY,
    authDomain: env.FIREBASE_AUTH_DOMAIN,
    appId: env.FIREBASE_APP_ID,
  };
  const max = Number(env.AI_GLOBAL_DAILY_LIMIT ?? 125);
  if (
    !Object.values(config).every((x) => x?.trim()) ||
    config.authDomain !== projectId + ".firebaseapp.com" ||
    env.FIRESTORE_DATABASE !== "recipebox" ||
    !Number.isSafeInteger(max) ||
    max < 1
  )
    throw Error("Tarkista Firebase- ja kiintiöasetukset");
  return { config, max, emulator };
}

export class Denied extends Error {}
export function approved(p) {
  if (
    !p ||
    p.enabled !== true ||
    !Object.hasOwn(limits, p.role) ||
    p.dailyAiLimit !== limits[p.role] ||
    (p.expiresAt != null && !(p.expiresAt.toMillis?.() > Date.now()))
  )
    throw new Denied();
  return p;
}

export function firebaseIdentity(auth, db) {
  return async (req) => {
    const token = /^Bearer ([^\s]+)$/i.exec(
      req.get("authorization") || "",
    )?.[1];
    if (!token) return null;
    let claims;
    try {
      claims = await auth.verifyIdToken(token, true);
    } catch (e) {
      if (e.code === "auth/user-disabled") throw new Denied();
      if (
        [
          "auth/internal-error",
          "auth/insufficient-permission",
          "app/network-error",
        ].includes(e.code)
      )
        throw e;
      return null;
    }
    if (
      !claims.uid ||
      claims.firebase?.sign_in_provider !== "password" ||
      claims.firebase?.tenant
    )
      throw new Denied();
    const id = profileId(claims.uid);
    const p = approved(
      (await db.collection("recipeboxProfiles").doc(id).get()).data(),
    );
    return { id, role: p.role, google: true };
  };
}

// Käyttäjän ja koko sovelluksen laskurit sekä pyyntökuitti kuuluvat samaan
// tapahtumaan. Firestore voi suorittaa tämän funktion uudelleen kilpailutilanteessa.
// Mallikutsua ei siksi koskaan tehdä tapahtuman sisällä.
export function quotaService(db, max, clock = () => new Date()) {
  return async (id, key) => {
    const day = dayKey(clock());
    const profile = db.collection("recipeboxProfiles").doc(id);
    const total = db.collection("recipeboxUsage").doc(day);
    const daily = profile.collection("days").doc(day);
    const receipt = key && profile.collection("requests").doc(key);
    return db.runTransaction(async (tx) => {
      const [user, own, all, prior] = await tx.getAll(
        profile,
        daily,
        total,
        ...(receipt ? [receipt] : []),
      );
      const p = approved(user.data());
      const used = own.get("count") ?? 0,
        global = all.get("count") ?? 0;
      if (![used, global].every((n) => Number.isSafeInteger(n) && n >= 0))
        throw Error("Laskurivirhe");
      const available = Math.max(
        0,
        Math.min(p.dailyAiLimit - used, max - global),
      );
      const result = {
        day,
        role: p.role,
        limit: p.dailyAiLimit,
        remaining: available,
      };
      if (!receipt) return result;
      if (prior.exists) return { ...result, duplicate: true };
      if (!available) return result;
      tx.set(daily, { count: used + 1 });
      tx.set(total, { count: global + 1 });
      tx.create(receipt, { day });
      return { ...result, reserved: true, remaining: available - 1 };
    });
  };
}

export function firebaseServices(env, db) {
  const { config, max, emulator } = settings(env);
  const admin = initializeApp({
    projectId: config.projectId,
    credential: applicationDefault(),
  });
  return {
    identity: firebaseIdentity(getAuth(admin), db),
    quota: quotaService(db, max),
    runtime: { mode: "firebase", config, ...(emulator ? { emulator } : {}) },
  };
}
