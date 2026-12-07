import { describe, expect, it } from "vitest";
import {
  hmacSha256Hex,
  signBody,
  timingSafeEqual,
  verifySignature,
} from "../convex/lib/hmac";

describe("HMAC signing", () => {
  it("matches the RFC 4231 / known SHA-256 vector", async () => {
    // key = "key", message = "The quick brown fox jumps over the lazy dog"
    const digest = await hmacSha256Hex(
      "key",
      "The quick brown fox jumps over the lazy dog",
    );
    expect(digest).toBe(
      "f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8",
    );
  });

  it("verifies a signature it produced", async () => {
    const now = Date.now();
    const body = JSON.stringify({ hello: "world" });
    const header = await signBody("secret", body, Math.floor(now / 1000));
    const result = await verifySignature("secret", header, body, {
      nowMs: now,
    });
    expect(result.ok).toBe(true);
  });

  it("rejects a tampered body", async () => {
    const now = Date.now();
    const header = await signBody("secret", '{"amount":1}', Math.floor(now / 1000));
    const result = await verifySignature(
      "secret",
      header,
      '{"amount":100}',
      { nowMs: now },
    );
    expect(result.ok).toBe(false);
  });

  it("rejects a wrong secret", async () => {
    const now = Date.now();
    const header = await signBody("secret", "body", Math.floor(now / 1000));
    const result = await verifySignature("other-secret", header, "body", {
      nowMs: now,
    });
    expect(result.ok).toBe(false);
  });

  it("rejects a stale timestamp (replay window)", async () => {
    const now = Date.now();
    const old = Math.floor(now / 1000) - 10 * 60;
    const header = await signBody("secret", "body", old);
    const result = await verifySignature("secret", header, "body", {
      nowMs: now,
    });
    expect(result.ok).toBe(false);
  });

  it("rejects malformed headers", async () => {
    expect((await verifySignature("s", null, "body")).ok).toBe(false);
    expect((await verifySignature("s", "v1=abc", "body")).ok).toBe(false);
    expect((await verifySignature("s", "t=abc,v1=def", "body")).ok).toBe(false);
  });

  it("compares without early exit", () => {
    expect(timingSafeEqual("abcd", "abcd")).toBe(true);
    expect(timingSafeEqual("abcd", "abce")).toBe(false);
    expect(timingSafeEqual("abc", "abcd")).toBe(false);
  });
});
