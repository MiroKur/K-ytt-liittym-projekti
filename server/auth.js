import { Denied } from "./firebase.js";
import { createHash, randomBytes } from "node:crypto";
import { parseCookie } from "cookie";
import { createRemoteJWKSet, jwtVerify } from "jose";

const keys = createRemoteJWKSet(
  new URL("https://www.gstatic.com/iap/verify/public_key-jwk"),
);
const hash = (value) => createHash("sha256").update(value).digest("hex");

export function iapIdentity(audience, keySet = keys) {
  if (!audience?.trim()) throw new Error("IAP_AUDIENCE puuttuu");
  return async (req) => {
    const { payload } = await jwtVerify(
      req.get("x-goog-iap-jwt-assertion"),
      keySet,
      {
        issuer: "https://cloud.google.com/iap",
        audience,
        algorithms: ["ES256"],
        requiredClaims: ["sub", "exp", "iat"],
        maxTokenAge: "11m",
        clockTolerance: 30,
      },
    );
    if (typeof payload.sub !== "string" || !payload.sub.trim()) return null;
    return { id: hash("iap:" + payload.sub), google: true };
  };
}

// A local collection belongs to the holder of a persistent, opaque cookie.
// Never accept a client-supplied account ID or use this mode on Cloud Run.
export function localIdentity(req, res) {
  if (!["localhost", "127.0.0.1", "[::1]"].includes(req.hostname)) return null;
  let token = parseCookie(req.headers.cookie || "").recipebox_session;
  if (!/^[a-f0-9]{64}$/.test(token || "")) {
    if (
      req.path === "/recommendations/status" ||
      req.path === "/recommendations"
    )
      return { id: "local-gemini" };
    if (req.method !== "GET" || req.path !== "/favorites") return null;
    token = randomBytes(32).toString("hex");
    res.cookie("recipebox_session", token, {
      httpOnly: true,
      sameSite: "strict",
      maxAge: 365 * 86400000,
      path: "/api",
    });
  }
  return { id: hash("local:" + token), google: false };
}

export function authenticate(identity, firebase = false) {
  return async (req, res, next) => {
    try {
      const user = await identity(req, res);
      if (user) {
        req.user = user;
        return next();
      }
    } catch (error) {
      if (error instanceof Denied)
        return res
          .status(403)
          .json({ error: "Tällä tilillä ei ole käyttöoikeutta." });
      if (firebase)
        return res
          .status(503)
          .json({ error: "Käyttöoikeutta ei voitu tarkistaa." });
      // No token, claims or underlying provider errors in the response.
    }
    res.status(401).json({
      error:
        "Kirjautuminen ei ole voimassa. Päivitä sivu ja kirjaudu uudelleen.",
    });
  };
}
