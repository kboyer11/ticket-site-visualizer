import assert from "node:assert/strict";
import { test } from "node:test";
import { checkPassword, hashPassword } from "./passwords.js";

test("accepts the right password and rejects others", async () => {
  const stored = await hashPassword("correct horse");
  assert.equal(await checkPassword("correct horse", stored), true);
  assert.equal(await checkPassword("Correct horse", stored), false);
});

test("the same password gets a different hash each time, and is never stored", async () => {
  const [a, b] = await Promise.all([hashPassword("same password"), hashPassword("same password")]);
  assert.notEqual(a, b);
  assert.ok(!a.includes("same password"));
});

test("an unknown user's empty hash never matches", async () => {
  assert.equal(await checkPassword("", ""), false);
  assert.equal(await checkPassword("anything", "!"), false);
});
