import assert from "node:assert/strict";
import { test } from "node:test";

process.env.JWT_SECRET ??= "a-secret-used-only-by-these-tests";
const { createToken, readToken } = await import("./tokens.js");
const user = { id: 7, username: "ana" };
const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

test("reads back the user it was signed for", async () => {
  assert.deepEqual(await readToken(await createToken(user)), user);
});

test("rejects a token whose user was changed", async () => {
  const [header, , signature] = (await createToken(user)).split(".");
  const forged = encode({ id: 1, username: "maya", exp: Math.floor(Date.now() / 1000) + 60 });
  assert.equal(await readToken(`${header}.${forged}.${signature}`), null);
});

test("rejects unsigned, expired, and broken tokens", async () => {
  const exp = Math.floor(Date.now() / 1000) + 60;
  assert.equal(await readToken(`${encode({ alg: "none" })}.${encode({ ...user, exp })}.`), null);
  assert.equal(await readToken(await createToken(user, -10)), null);
  assert.equal(await readToken("nonsense"), null);
});
