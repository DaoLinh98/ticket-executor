import { test } from "node:test";
import assert from "node:assert/strict";
import {
  hashPassword, verifyPassword, DUMMY_HASH, hashToken, newToken,
  validateRegistration, isAdminEmail, rateLimit,
} from "../lib/authCore";

test("password hash verifies the right password only", async () => {
  const h = await hashPassword("correct horse");
  assert.equal(await verifyPassword("correct horse", h), true);
  assert.equal(await verifyPassword("wrong", h), false);
  assert.equal(await verifyPassword("x", DUMMY_HASH), false);
  assert.notEqual(h, await hashPassword("correct horse"), "salted");
});

test("tokens are random and hashed deterministically", () => {
  assert.notEqual(newToken(), newToken());
  assert.equal(hashToken("a"), hashToken("a"));
  assert.notEqual(hashToken("a"), hashToken("b"));
});

test("registration validation", () => {
  const ok = { email: "A@b.co", username: "Liam_1", password: "12345678" };
  assert.equal(validateRegistration(ok), null);
  assert.ok(validateRegistration({ ...ok, email: "nope" }));
  assert.ok(validateRegistration({ ...ok, username: "a b" }));
  assert.ok(validateRegistration({ ...ok, username: "ab" }));
  assert.ok(validateRegistration({ ...ok, password: "short" }));
});

test("ADMIN_EMAIL matches case-insensitively, comma-separated", () => {
  assert.equal(isAdminEmail("Boss@x.com", "a@x.com, boss@x.com"), true);
  assert.equal(isAdminEmail("other@x.com", "boss@x.com"), false);
  assert.equal(isAdminEmail("a@x.com", ""), false);
});

test("rateLimit blocks past the limit and recovers after the window", () => {
  assert.equal(rateLimit("k", 2, 1000, 0), true);
  assert.equal(rateLimit("k", 2, 1000, 10), true);
  assert.equal(rateLimit("k", 2, 1000, 20), false);
  assert.equal(rateLimit("k", 2, 1000, 2000), true);
});
