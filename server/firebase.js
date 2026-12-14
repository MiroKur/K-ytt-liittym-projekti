import { createHash } from "node:crypto";
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

import { getAppCheck } from "firebase-admin/app-check";

export const limits = Object.freeze({
  owner: 100,
  tester: 25,
  user: 25,
  guest: 10,
});
export function policy(env = {}) {
  const roles = Object.fromEntries(
    Object.entries(limits).map(([role, cap]) => [
      role,
      Number(env[`AI_${role.toUpperCase()}_DAILY_LIMIT`] ?? cap),
    ]),
  );
  const total = Number(env.AI_GLOBAL_DAILY_LIMIT ?? 125);
  const reserve = Number(env.AI_OWNER_RESERVE ?? 100);
  const shared = Number(env.AI_SHARED_DAILY_LIMIT ?? 25);
  const perMinute = Number(env.AI_PER_MINUTE ?? 6);
  if (
    ![total, reserve, shared, perMinute, ...Object.values(roles)].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) ||
    total < 1 ||
    reserve > total ||
    roles.guest > 10
  )
    throw Error("Tarkista AI-rajat");
  return {
    roles,
    total,
    reserve,
    shared: Math.min(shared, total - reserve),
    perMinute,
    guestAI: env.ALLOW_GUEST_AI === "true",
  };
}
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
  const budget = policy(env);
  if (
    !Object.values(config).every((x) => x?.trim()) ||
    config.authDomain !== projectId + ".firebaseapp.com" ||
    env.FIRESTORE_DATABASE !== "recipebox"
  )
    throw Error("Tarkista Firebase- ja kiintiöasetukset");
  return { config, budget, emulator };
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
    const provider = claims.firebase?.sign_in_provider;
    if (
      !claims.uid ||
      claims.firebase?.tenant ||
      !["password", "google.com", "anonymous"].includes(provider)
    )
      throw new Denied();
    const id = profileId(claims.uid);
    const ref = db.collection("recipeboxProfiles").doc(id);
    const saved = (await ref.get()).data();
    const guest = provider === "anonymous";
    if (
      !guest &&
      (!saved || saved.role === "user") &&
      claims.email_verified !== true
    ) {
      if (req.path === "/me" && req.method === "GET")
        return { id, unverified: true };
      throw new Denied();
    }
    const role = guest ? "guest" : "user";
    const profile = approved(
      saved ?? { role, enabled: true, dailyAiLimit: limits[role] },
    );
    if (
      guest !== (profile.role === "guest") ||
      (profile.role === "user" && claims.email_verified !== true) ||
      (profile.role === "tester" && provider !== "password")
    )
      throw new Denied();
    if (!saved && !guest) {
      try {
        await ref.create(profile);
      } catch (error) {
        if (error.code !== 6) throw error;
        return firebaseIdentity(auth, db)(req);
      }
    }
    return { id, role: profile.role, google: !guest };
  };
}

export function appVerifier(check, appId) {
  return async (token) => {
    if (!token) return false;
    try {
      return (await check.verifyToken(token)).appId === appId;
    } catch {
      return false;
    }
  };
}

// Käyttäjän ja koko sovelluksen laskurit sekä pyyntökuitti kuuluvat samaan
// tapahtumaan. Firestore voi suorittaa tämän funktion uudelleen kilpailutilanteessa.
// Mallikutsua ei siksi koskaan tehdä tapahtuman sisällä.
export function quotaService(db, budget, clock = () => new Date()) {
  if (typeof budget === "number")
    budget = policy({ AI_GLOBAL_DAILY_LIMIT: budget });
  return async (id, key, role) => {
    const now = clock();
    const day = dayKey(now);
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
      const p = approved(
        user.data() ??
          (role === "guest"
            ? { role, enabled: true, dailyAiLimit: limits.guest }
            : null),
      );
      if (role && role !== p.role) throw new Denied();
      const used = own.get("count") ?? 0;
      const global = all.get("count") ?? 0;
      // Older records lack a breakdown. Charge their unknown usage to the shared pool.
      const shared = all.get("shared") ?? global;
      const starts = all.get("starts") ?? [];
      if (
        ![used, global, shared].every(
          (n) => Number.isSafeInteger(n) && n >= 0,
        ) ||
        !Array.isArray(starts) ||
        !starts.every(Number.isSafeInteger)
      )
        throw Error("Laskurivirhe");
      const recent = starts.filter((t) => t > now.getTime() - 60000);
      const limit = budget.roles[p.role];
      const personalRemaining = Math.max(0, limit - used);
      const sharedRemaining = Math.max(
        0,
        p.role === "owner"
          ? budget.total - global
          : Math.min(budget.total - global, budget.shared - shared),
      );
      const enabled = p.role !== "guest" || budget.guestAI;
      const remaining = enabled
        ? Math.min(personalRemaining, sharedRemaining)
        : 0;
      const result = {
        day,
        role: p.role,
        limit,
        remaining,
        personalRemaining,
        sharedRemaining,
        enabled,
      };
      if (!receipt) return result;
      if (prior.exists) return { ...result, duplicate: true };
      if (!remaining) return result;
      if (recent.length >= budget.perMinute)
        return { ...result, throttled: true };
      tx.set(daily, { count: used + 1 });
      tx.set(total, {
        count: global + 1,
        shared: shared + Number(p.role !== "owner"),
        starts: [...recent, now.getTime()],
      });
      tx.create(receipt, { day });
      return {
        ...result,
        reserved: true,
        remaining: remaining - 1,
        personalRemaining: personalRemaining - 1,
        sharedRemaining: sharedRemaining - 1,
      };
    });
  };
}

export function firebaseServices(env, db) {
  const { config, budget, emulator } = settings(env);
  const admin = initializeApp({
    projectId: config.projectId,
    credential: applicationDefault(),
  });
  return {
    identity: firebaseIdentity(getAuth(admin), db),
    quota: quotaService(db, budget),
    verifyApp: appVerifier(getAppCheck(admin), config.appId),
    requestDeletion: (id) =>
      db
        .collection("recipeboxDeletionRequests")
        .doc(id)
        .create({ requestedAt: new Date() })
        .catch((e) => {
          if (e.code !== 6) throw e;
        }),
    runtime: {
      mode: "firebase",
      config,
      siteKey: env.RECAPTCHA_SITE_KEY || "",
      ...(emulator ? { emulator } : {}),
    },
  };
}
