import { describe, expect, it } from "vitest";
import { decryptJSON, encryptJSON, hashPassword, signToken, verifyPassword, verifyToken } from "../server/crypto";

describe("encryption at rest", () => {
  it("round-trips and hides the plaintext", () => {
    const sealed = encryptJSON({ hash: "secret-value" });
    expect(JSON.stringify(sealed)).not.toContain("secret-value");
    expect(decryptJSON(sealed)).toEqual({ hash: "secret-value" });
  });
  it("uses a fresh IV each time", () => {
    expect(encryptJSON(1).iv).not.toBe(encryptJSON(1).iv);
  });
  it("rejects tampered ciphertext", () => {
    const sealed = encryptJSON({ a: 1 });
    const data = Buffer.from(sealed.data, "base64");
    data[0] ^= 1;
    expect(() => decryptJSON({ ...sealed, data: data.toString("base64") })).toThrow();
  });
  it("cannot be read with another root secret", () => {
    const sealed = encryptJSON({ a: 1 });
    process.env.LOCAL_SECRET = "other";
    try {
      expect(() => decryptJSON(sealed)).toThrow();
    } finally {
      delete process.env.LOCAL_SECRET;
    }
  });
});

describe("passwords", () => {
  it("verifies the right password only", async () => {
    const stored = await hashPassword("correct horse battery");
    expect(stored.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("correct horse battery", stored)).toBe(true);
    expect(await verifyPassword("wrong", stored)).toBe(false);
    expect(await verifyPassword("x", "garbage")).toBe(false);
  });
  it("salts every hash", async () => {
    expect(await hashPassword("same")).not.toBe(await hashPassword("same"));
  });
});

describe("session tokens", () => {
  it("accepts a valid token and rejects tampering", () => {
    const token = signToken({ sub: "admin", sv: 1 }, 60);
    expect(verifyToken(token)?.sub).toBe("admin");
    const [body, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ sub: "admin", sv: 99, exp: 9e9 })).toString("base64url");
    expect(verifyToken(`${forged}.${sig}`)).toBeNull();
    expect(verifyToken(`${body}.${sig.slice(0, -2)}xx`)).toBeNull();
    expect(verifyToken("nonsense")).toBeNull();
  });
  it("expires", () => {
    const token = signToken({ sub: "admin" }, 60, 0);
    expect(verifyToken(token, 61_000)).toBeNull();
  });
});
