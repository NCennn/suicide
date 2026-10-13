import { createPublicKey, type JsonWebKey } from "node:crypto";
import jwt from "jsonwebtoken";
import { HttpError } from "../errors/httpError.js";

const CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs";
let cachedKeys: { keys: (JsonWebKey & { kid: string })[]; expiresAt: number } | null = null;

async function googleKeys() {
  if (cachedKeys && cachedKeys.expiresAt > Date.now()) return cachedKeys.keys;
  const response = await fetch(CERTS_URL);
  if (!response.ok) throw new HttpError(503, "GOOGLE_UNAVAILABLE", "Google sign-in is temporarily unavailable");
  const maxAge = Number(/max-age=(\d+)/.exec(response.headers.get("cache-control") ?? "")?.[1] ?? 3600);
  cachedKeys = { keys: ((await response.json()) as { keys: (JsonWebKey & { kid: string })[] }).keys, expiresAt: Date.now() + maxAge * 1000 };
  return cachedKeys.keys;
}

export type GoogleIdentity = { email: string; fullName: string };

/** Verifikasi ID token Google Identity Services: tanda tangan RS256, audience, issuer, kedaluwarsa, email terverifikasi. */
export async function verifyGoogleIdToken(credential: string, clientId: string): Promise<GoogleIdentity> {
  const invalid = new HttpError(401, "INVALID_GOOGLE_TOKEN", "Google sign-in could not be verified");
  const kid = jwt.decode(credential, { complete: true })?.header.kid;
  const jwk = (await googleKeys()).find((key) => key.kid === kid);
  if (!jwk) throw invalid;
  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(credential, createPublicKey({ key: jwk, format: "jwk" }), {
      algorithms: ["RS256"],
      audience: clientId,
      issuer: ["accounts.google.com", "https://accounts.google.com"]
    }) as jwt.JwtPayload;
  } catch {
    throw invalid;
  }
  if (payload.email_verified !== true || typeof payload.email !== "string") throw invalid;
  const email = payload.email.toLowerCase();
  const fullName = typeof payload.name === "string" && payload.name.trim() ? payload.name.trim().slice(0, 120) : email.split("@")[0];
  return { email, fullName };
}
