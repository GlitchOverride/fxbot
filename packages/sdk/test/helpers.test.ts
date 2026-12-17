import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { isId } from "../src/store.ts";
import { readKey, seal, unseal, withoutSecrets } from "../src/secrets.ts";

test("isId accepts only twelve lowercase hexadecimal characters", () => {
  assert.equal(isId("012345abcdef"), true);
  assert.equal(isId("012345ABCDEf"), false);
  assert.equal(isId("012345abcde"), false);
  assert.equal(isId("012345abcdef0"), false);
});

test("readKey trims base64 and requires exactly 32 bytes", () => {
  const bytes = randomBytes(32);
  assert.deepEqual(readKey(` ${bytes.toString("base64")}\n`), bytes);
  assert.throws(() => readKey("not a key"), /32 random bytes in base64/);
  assert.throws(() => readKey(Buffer.alloc(31).toString("base64")), /32 random bytes in base64/);
});

test("sealed values are authenticated and bound to their record id", () => {
  const key = randomBytes(32);
  const value = { apiKey: "test-only secret" };
  const sealed = seal(key, "provider-a", value);
  assert.deepEqual(unseal(key, "provider-a", sealed), value);
  assert.throws(() => unseal(key, "provider-b", sealed));
});

test("withoutSecrets masks credentials in failed responses and leaves success alone", async () => {
  const successful = new Response("ok");
  assert.equal(await withoutSecrets(successful, ["token"]), successful);

  const failed = await withoutSecrets(new Response("bad token", { status: 401 }), ["token"]);
  assert.equal(failed.status, 401);
  assert.equal(await failed.text(), "bad ********");
});
