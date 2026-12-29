// Password and token primitives. PBKDF2 via WebCrypto, no dependencies.

const ITERATIONS = 210_000;

const enc = new TextEncoder();

function toHex(buffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function randomHex(bytes = 32) {
  return toHex(crypto.getRandomValues(new Uint8Array(bytes)));
}

async function pbkdf2(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations },
    key,
    256
  );
  return toHex(bits);
}

export async function hashPassword(password) {
  const salt = randomHex(16);
  const hash = await pbkdf2(password, salt, ITERATIONS);
  return { salt, hash: `pbkdf2$${ITERATIONS}$${salt}$${hash}` };
}

export async function verifyPassword(password, stored) {
  const parts = String(stored || "").split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const [, iterations, salt, expected] = parts;
  const actual = await pbkdf2(password, salt, Number(iterations) || ITERATIONS);
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i += 1) diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

export async function sha256(value) {
  const bits = await crypto.subtle.digest("SHA-256", enc.encode(value));
  return toHex(bits);
}

// Device tokens: shown once to the app, stored hashed.
export const TOKEN_PREFIX = "op_";

export function newToken() {
  return TOKEN_PREFIX + randomHex(24);
}

// Short, unambiguous pairing code: no vowels, no look-alikes.
const ALPHABET = "BCDFGHJKLMNPQRSTVWXYZ23456789";

export function newPairCode(length = 6) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join("");
}

export function sessionCookie(value, maxAge = 60 * 60 * 24 * 30) {
  return `op_sess=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

export function clearSessionCookie() {
  return "op_sess=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0";
}

export function readCookie(request, name) {
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return "";
}
