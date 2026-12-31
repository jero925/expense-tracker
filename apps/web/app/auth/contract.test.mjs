import assert from "node:assert/strict";
import test from "node:test";
import { loginInput, loginResponse, profileResponse } from "./contract.ts";

test("normalizes the email and keeps the original Unicode passphrase", () => {
  const passphrase = ` ${"💫".repeat(15)} `;
  assert.deepEqual(loginInput.parse({ email: "  TEST@example.test ", passphrase }), {
    email: "test@example.test", passphrase,
  });
});

test("rejects malformed email, blank and out-of-range passphrases", () => {
  assert.equal(loginInput.safeParse({ email: "invalid", passphrase: "valid passphrase!" }).success, false);
  for (const passphrase of [" ".repeat(15), "💫".repeat(14), "a".repeat(257), "phrase with\nline break"]) {
    assert.equal(loginInput.safeParse({ email: "test@example.test", passphrase }).success, false);
  }
});

test("rejects invalid session or profile responses", () => {
  const accessToken = "A".repeat(43);
  const expiresAt = "2026-12-28T23:00:00.000Z";
  assert.equal(loginResponse.safeParse({ accessToken, expiresAt, tokenType: "Bearer" }).success, true);
  assert.equal(loginResponse.safeParse({ accessToken: "invalid", expiresAt, tokenType: "Bearer" }).success, false);
  assert.equal(loginResponse.safeParse({ accessToken, expiresAt: "tomorrow", tokenType: "Bearer" }).success, false);
  assert.equal(profileResponse.safeParse({ id: "invalid", email: "test@example.test" }).success, false);
});
