import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  getToken,
} from "firebase/app-check";
import { initializeApp } from "firebase/app";
import {
  initializeAuth,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  signInWithPopup,
  signInAnonymously,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  reauthenticateWithCredential,
  EmailAuthProvider,
  linkWithPopup,
  updatePassword,
  reauthenticateWithPopup,
  browserSessionPersistence,
  onAuthStateChanged,
  connectAuthEmulator,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";

// Vain välilehden istunto säilyy sivun päivityksessä. SDK uusii ID-tokenin.
// Jokainen tunnuksen vaihto mitätöi vanhat keskeneräiset vastaukset.
let auth,
  appCheck,
  generation = 0,
  message = "",
  state = { phase: "pending" };
const listeners = new Set();
export function subscribe(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}
export function snapshot() {
  return state;
}
function publish(next) {
  state = next;
  listeners.forEach((fn) => fn());
}

// Authorization lisätään vain oman palvelun reiteille.
export async function api(path, options = {}) {
  if (!path.startsWith("/api/")) throw Error();
  const user = auth?.currentUser;
  const version = generation;
  const headers = new Headers(options.headers);
  if (auth) {
    if (!user) throw Error();
    if (path === "/api/recommendations" && options.method === "POST") {
      try {
        if (!appCheck) throw Error();
        headers.set("X-Firebase-AppCheck", (await getToken(appCheck)).token);
      } catch {
        return Response.json(
          {
            error:
              "AI-haku vaatii sovelluksen varmennuksen. Tarkista selaimen suojausasetukset tai yritä myöhemmin.",
          },
          { status: 412 },
        );
      }
    }
    headers.set("Authorization", "Bearer " + (await user.getIdToken()));
    if (version !== generation) throw Error();
  }
  const res = await fetch(path, { ...options, headers });
  if (version !== generation) throw Error();
  if (auth && (res.status === 401 || res.status === 403)) {
    await logout(
      res.status === 403
        ? "Tilillä ei ole käyttöoikeutta. Ota yhteyttä ylläpitäjään."
        : "Istunto päättyi. Kirjaudu uudelleen.",
    );
    throw Error();
  }
  return res;
}

export async function refresh() {
  if (!auth?.currentUser) return;
  const user = auth.currentUser;
  const version = generation;
  const serial = ++refreshId;
  try {
    const res = await api("/api/me", { signal: AbortSignal.timeout(12000) });
    if (res.status === 428) {
      if (version === generation) publish({ phase: "verify" });
      return;
    }
    if (!res.ok) throw Error();
    const profile = await res.json();
    if (version === generation && serial === refreshId)
      publish({
        phase: "ready",
        profile,
        version,
        providers: user.providerData.map((p) => p.providerId),
      });
  } catch {
    if (version === generation && serial === refreshId)
      await logout("Käyttöoikeuden tarkistus epäonnistui. Yritä uudelleen.");
  }
}
let refreshId = 0;
export async function login(email, password, mode) {
  if (mode === "reset") return sendPasswordResetEmail(auth, email);
  if (mode === "google") return signInWithPopup(auth, new GoogleAuthProvider());
  if (mode === "guest") return signInAnonymously(auth);
  if (mode === "register") {
    const { user } = await createUserWithEmailAndPassword(
      auth,
      email,
      password,
    );
    await sendEmailVerification(user);
    return;
  }
  message = "";
  await signInWithEmailAndPassword(auth, email, password);
}
export async function logout(reason = "") {
  message = reason;
  generation++;
  publish({ phase: "pending" });
  history.replaceState(null, "", location.pathname);
  try {
    await signOut(auth);
  } catch {
    publish({ phase: "failed" });
  }
}

export async function start() {
  try {
    const response = await fetch("/api/config", {
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw Error();
    const runtime = await response.json();
    if (["local", "iap"].includes(runtime.mode))
      return publish({ phase: "ready" });
    if (runtime.mode !== "firebase") throw Error();
    const app = initializeApp(runtime.config);
    if (runtime.siteKey)
      appCheck = initializeAppCheck(app, {
        provider: new ReCaptchaEnterpriseProvider(runtime.siteKey),
      });
    auth = initializeAuth(app, {
      popupRedirectResolver: browserPopupRedirectResolver,
      persistence: browserSessionPersistence,
    });
    if (runtime.emulator)
      connectAuthEmulator(auth, "http://" + runtime.emulator, {
        disableWarnings: true,
      });
    onAuthStateChanged(
      auth,
      (user) => {
        generation++;
        publish(user ? { phase: "pending" } : { phase: "login", message });
        if (user) void refresh();
      },
      () => publish({ phase: "failed" }),
    );
  } catch {
    publish({ phase: "failed" });
  }
}

export async function verifyEmail(resend) {
  const user = auth.currentUser;
  if (resend) return sendEmailVerification(user);
  await user.reload();
  if (!user.emailVerified) throw Error();
  await user.getIdToken(true);
  await refresh();
}

export async function linkAccount(password) {
  const user = auth.currentUser;
  if (state.profile?.role !== "user" || !user?.emailVerified || !user.email)
    throw Error();
  const credential = EmailAuthProvider.credential(user.email, password);
  const google = new GoogleAuthProvider();
  google.setCustomParameters({ prompt: "select_account" });
  if (state.providers.includes("password")) {
    await reauthenticateWithCredential(user, credential);
    await linkWithPopup(user, google);
  } else {
    await reauthenticateWithPopup(user, google);
    // A password change revokes older sessions, including the popup's token.
    await updatePassword(user, password);
    if (auth.currentUser?.uid !== user.uid) return;
    generation++;
    await reauthenticateWithCredential(user, credential);
  }
  await user.reload();
  await refresh();
}
