import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

const CIPHER = "aes-256-gcm";
const NONCE_BYTES = 12;
const TAG_BYTES = 16;

const keyOf = (secret: string) => Buffer.from(hkdfSync("sha256", secret, "", "skill-token", 32));

/**
 * Encrypts a token under a key derived from the auth secret. `owner` names whose token it is and is
 * authenticated with it, so a sealed token copied to another account's row does not open there.
 */
export const sealToken = (token: string, owner: string, secret: string) => {
  const nonce = randomBytes(NONCE_BYTES);
  const cipher = createCipheriv(CIPHER, keyOf(secret), nonce).setAAD(Buffer.from(owner));
  const sealed = Buffer.concat([cipher.update(token, "utf-8"), cipher.final()]);

  return Buffer.concat([nonce, cipher.getAuthTag(), sealed]).toString("base64url");
};

/** The token `sealToken` sealed for this owner, or null when it is not theirs, altered, or sealed under an earlier secret. */
export const openToken = (sealed: string, owner: string, secret: string) => {
  const bytes = Buffer.from(sealed, "base64url");

  try {
    const decipher = createDecipheriv(CIPHER, keyOf(secret), bytes.subarray(0, NONCE_BYTES), {
      authTagLength: TAG_BYTES,
    })
      .setAAD(Buffer.from(owner))
      .setAuthTag(bytes.subarray(NONCE_BYTES, NONCE_BYTES + TAG_BYTES));

    return Buffer.concat([
      decipher.update(bytes.subarray(NONCE_BYTES + TAG_BYTES)),
      decipher.final(),
    ]).toString("utf-8");
  } catch {
    return null;
  }
};
