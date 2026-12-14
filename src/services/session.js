import { initializeApp } from "firebase/app";
import {
  initializeAuth,
  browserSessionPersistence,
  onAuthStateChanged,
  connectAuthEmulator,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";

// Vain välilehden istunto säilyy sivun päivityksessä. SDK uusii ID-tokenin.
// Jokainen tunnuksen vaihto mitätöi vanhat keskeneräiset vastaukset.
let auth,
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
  const version = generation;
  const serial = ++refreshId;
  try {
    const res = await api("/api/me", { signal: AbortSignal.timeout(12000) });
    if (!res.ok) throw Error();
    const profile = await res.json();
    if (version === generation && serial === refreshId)
      publish({ phase: "ready", profile, version });
  } catch {
    if (version === generation && serial === refreshId)
      await logout("Käyttöoikeuden tarkistus epäonnistui. Yritä uudelleen.");
  }
}
let refreshId = 0;
export async function login(email, password) {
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
    auth = initializeAuth(initializeApp(runtime.config), {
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
