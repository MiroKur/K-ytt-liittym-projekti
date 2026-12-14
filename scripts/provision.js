import { Firestore, FieldValue, Timestamp } from "@google-cloud/firestore";
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { limits, profileId } from "../server/firebase.js";

// Vain erillinen ylläpitäjä ajaa tämän. UID annetaan ympäristöstä, ei Gitistä.
const [role, displayName, expiry] = process.argv.slice(2);
const uid = process.env.RECIPEBOX_UID?.trim();
const projectId = "recipebox-517714";
if (
  !uid ||
  !["owner", "tester"].includes(role) ||
  !displayName?.trim() ||
  displayName.length > 80 ||
  (expiry && (!expiry.endsWith("Z") || !(Date.parse(expiry) > Date.now()))) ||
  process.env.FIREBASE_AUTH_EMULATOR_HOST ||
  process.env.FIRESTORE_EMULATOR_HOST ||
  process.env.K_SERVICE
) {
  console.error(
    "Tarkista UID, rooli, näyttönimi, mahdollinen UTC-päättymisaika ja ajoympäristö.",
  );
  process.exit(1);
}
const db = new Firestore({ projectId, databaseId: "recipebox" });
try {
  const auth = getAuth(
    initializeApp({ projectId, credential: applicationDefault() }),
  );
  const user = await auth.getUser(uid);
  if (
    user.disabled ||
    !user.providerData.some((p) => p.providerId === "password")
  )
    throw Error();
  // create epäonnistuu, jos profiili on jo olemassa. Vanhoja suosikkeja ei käsitellä.
  await db
    .collection("recipeboxProfiles")
    .doc(profileId(user.uid))
    .create({
      role,
      displayName: displayName.trim(),
      enabled: true,
      dailyAiLimit: limits[role],
      createdAt: FieldValue.serverTimestamp(),
      ...(expiry ? { expiresAt: Timestamp.fromDate(new Date(expiry)) } : {}),
    });
  console.log("Uusi profiili hyväksytty:", role);
} catch (e) {
  console.error(
    e.code === 6
      ? "Profiili on jo olemassa. Sitä ei muutettu."
      : "Luonti epäonnistui. Tarkista tili, kirjautumistapa ja oikeudet.",
  );
  process.exitCode = 1;
} finally {
  await db.terminate();
}
