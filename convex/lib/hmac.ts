/**
 * HMAC-SHA256 request signing shared by Convex and n8n.
 *
 * Header format:  x-lendloop-signature: t=<unix-seconds>,v1=<hex>
 * Signed message:  `${t}.${rawBody}`
 *
 * The receiver must verify against the RAW body text (before JSON.parse)
 * and reject stale timestamps and replayed signatures.
 */

const encoder = new TextEncoder();

export type SignatureCheck =
  | { ok: true; timestamp: number; signature: string }
  | { ok: false; error: string };

function toHex(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) out += byte.toString(16).padStart(2, "0");
  return out;
}

export async function hmacSha256Hex(
  secret: string,
  message: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(message),
  );
  return toHex(new Uint8Array(signature));
}

/** Constant-time string comparison (no early exit on mismatch). */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function buildSignatureHeader(
  timestamp: number,
  signature: string,
): string {
  return `t=${timestamp},v1=${signature}`;
}

export async function signBody(
  secret: string,
  body: string,
  timestamp = Math.floor(Date.now() / 1000),
): Promise<string> {
  const signature = await hmacSha256Hex(secret, `${timestamp}.${body}`);
  return buildSignatureHeader(timestamp, signature);
}

export async function verifySignature(
  secret: string,
  header: string | null | undefined,
  body: string,
  options: { nowMs?: number; toleranceMs?: number } = {},
): Promise<SignatureCheck> {
  const { nowMs = Date.now(), toleranceMs = 5 * 60_000 } = options;
  if (!header) return { ok: false, error: "Missing signature header." };

  const parts = new Map<string, string>();
  for (const piece of header.split(",")) {
    const index = piece.indexOf("=");
    if (index === -1) continue;
    parts.set(piece.slice(0, index).trim(), piece.slice(index + 1).trim());
  }
  const timestampRaw = parts.get("t");
  const signature = parts.get("v1");
  if (!timestampRaw || !signature) {
    return { ok: false, error: "Malformed signature header." };
  }

  const timestamp = Number(timestampRaw);
  if (!Number.isFinite(timestamp)) {
    return { ok: false, error: "Malformed timestamp." };
  }
  if (Math.abs(nowMs - timestamp * 1000) > toleranceMs) {
    return { ok: false, error: "Signature timestamp is outside the allowed window." };
  }

  const expected = await hmacSha256Hex(secret, `${timestamp}.${body}`);
  if (!timingSafeEqual(expected, signature.toLowerCase())) {
    return { ok: false, error: "Invalid signature." };
  }
  return { ok: true, timestamp, signature };
}
