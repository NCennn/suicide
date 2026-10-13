import { generateKeyPairSync } from "node:crypto";
import jwt from "jsonwebtoken";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { verifyGoogleIdToken } from "../src/services/googleIdToken.js";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const other = generateKeyPairSync("rsa", { modulusLength: 2048 });
const clientId = "client-123.apps.googleusercontent.com";
const claims = { email: "Mahasiswa@Gmail.com", email_verified: true, name: "Mahasiswa Uji" };
const sign = (payload: object, options: jwt.SignOptions = {}, key = privateKey) =>
  jwt.sign(payload, key, { algorithm: "RS256", keyid: "k1", audience: clientId, issuer: "https://accounts.google.com", expiresIn: "5m", ...options });

beforeAll(() => {
  const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1" };
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, headers: new Headers({ "cache-control": "max-age=60" }), json: async () => ({ keys: [jwk] }) }));
});

describe("verifyGoogleIdToken", () => {
  it("returns the verified, lower-cased identity", async () => {
    await expect(verifyGoogleIdToken(sign(claims), clientId)).resolves.toEqual({ email: "mahasiswa@gmail.com", fullName: "Mahasiswa Uji" });
  });

  it("rejects tokens for another app, unverified emails, wrong signer, unknown key, or expiry", async () => {
    const rejected = { status: 401, code: "INVALID_GOOGLE_TOKEN" };
    await expect(verifyGoogleIdToken(sign(claims, { audience: "other-app" }), clientId)).rejects.toMatchObject(rejected);
    await expect(verifyGoogleIdToken(sign({ ...claims, email_verified: false }), clientId)).rejects.toMatchObject(rejected);
    await expect(verifyGoogleIdToken(sign(claims, {}, other.privateKey), clientId)).rejects.toMatchObject(rejected);
    await expect(verifyGoogleIdToken(sign(claims, { keyid: "k2" }), clientId)).rejects.toMatchObject(rejected);
    await expect(verifyGoogleIdToken(sign(claims, { issuer: "https://evil.example" }), clientId)).rejects.toMatchObject(rejected);
    await expect(verifyGoogleIdToken(sign({ ...claims, iat: Math.floor(Date.now() / 1000) - 600 }, { expiresIn: 60 }), clientId)).rejects.toMatchObject(rejected);
  });
});
