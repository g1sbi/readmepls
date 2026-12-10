const ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";
const LENGTH = 24;

/** Unguessable public-link token. Uses Web Crypto so it works in browser and Node. */
export function newShareToken(): string {
  const bytes = new Uint8Array(LENGTH);
  globalThis.crypto.getRandomValues(bytes);
  // 64-char alphabet divides 256 evenly, so the mask introduces no modulo bias.
  return Array.from(bytes, (b) => ALPHABET[b & 63]).join("");
}

/** Shape check applied before a token is ever used in a PocketBase filter. */
export function isShareToken(s: string): boolean {
  return /^[A-Za-z0-9_-]{22,64}$/.test(s);
}
