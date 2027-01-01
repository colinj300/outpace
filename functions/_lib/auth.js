// Token, code and signature primitives. WebCrypto only, no dependencies.

const enc = new TextEncoder();

function toHex(buffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(text) {
  if (!/^(?:[0-9a-f]{2})+$/i.test(text)) return null;
  return Uint8Array.from(text.match(/../g), (pair) => parseInt(pair, 16));
}

export function randomHex(bytes = 32) {
  return toHex(crypto.getRandomValues(new Uint8Array(bytes)));
}

export async function sha256(value) {
  return toHex(await crypto.subtle.digest("SHA-256", enc.encode(value)));
}

function hmacKey(secret, use) {
  return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [use]);
}

export async function hmacHex(secret, message) {
  return toHex(await crypto.subtle.sign("HMAC", await hmacKey(secret, "sign"), enc.encode(message)));
}

// message = ts + "\n" + the exact body bytes. subtle.verify compares in constant time.
export async function checkSignature(secret, ts, body, signature) {
  const given = fromHex(String(signature || ""));
  if (!given || given.length !== 32) return false;
  const head = enc.encode(`${ts}\n`);
  const message = new Uint8Array(head.length + body.length);
  message.set(head);
  message.set(body, head.length);
  return crypto.subtle.verify("HMAC", await hmacKey(secret, "verify"), given, message);
}

// Device tokens: shown once to the app, stored hashed.
export const TOKEN_PREFIX = "op_";

export function newToken() {
  return TOKEN_PREFIX + randomHex(24);
}

// Short, unambiguous pace code: no vowels, no look-alikes. Public, not a secret.
const ALPHABET = "BCDFGHJKLMNPQRSTVWXYZ23456789";

export function newPairCode(length = 6) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join("");
}

export function readCookie(request, name) {
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return "";
}
