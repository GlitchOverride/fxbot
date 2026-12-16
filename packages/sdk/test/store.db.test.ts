import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import postgres from "postgres";
import test from "node:test";
import { createFxbot } from "../src/index.ts";
import { createSecrets, rotateSecrets } from "../src/secrets.ts";
import { createStore, newId } from "../src/store.ts";
import { schemaOf } from "../src/plugins.ts";
import { disposableDatabaseUrl } from "./database-url.ts";

const databaseUrl = disposableDatabaseUrl();
const scope = `fxbot_test_${randomUUID().replaceAll("-", "")}`;
const pluginName = `test-${randomUUID().slice(0, 8)}`;
const pluginSchema = schemaOf(pluginName);
// postgres.js 4 retains sql.array as a throwing stub, so use the installed package version.
const postgresPackage: unknown = JSON.parse(await readFile(new URL("../package.json", import.meta.resolve("postgres")), "utf8"));
if (typeof postgresPackage !== "object" || postgresPackage === null || !("version" in postgresPackage) || typeof postgresPackage.version !== "string")
  throw new Error("Could not read the installed postgres.js version.");
const postgresMajor = Number.parseInt(postgresPackage.version, 10);
if (!Number.isSafeInteger(postgresMajor)) throw new Error("The installed postgres.js version is invalid.");

test("SDK database integrations", async (t) => {
  const dataDir = await mkdtemp(path.join(os.tmpdir(), "fxbot-sdk-db-test-"));
  let store: Awaited<ReturnType<typeof createStore>> | undefined;
  let fxbot: Awaited<ReturnType<typeof createFxbot>> | undefined;
  let scopedUrl: string | undefined;
  const sql = postgres(databaseUrl, { max: 1, onnotice: () => {} });

  try {
    await sql`create extension if not exists vector with schema public`;
    await sql.unsafe(`create schema "${scope}"`);
    const [extension] = await sql<{ schema: string }[]>`
      select namespace.nspname as schema
      from pg_extension as extension
      join pg_namespace as namespace on namespace.oid = extension.extnamespace
      where extension.extname = 'vector'`;
    const url = new URL(databaseUrl);
    url.searchParams.set("options", `-csearch_path=${scope},${extension?.schema ?? "public"},public`);
    scopedUrl = url.toString();

    store = await createStore({ databaseUrl: scopedUrl, dataDir, backupsDir: path.join(dataDir, "backups") });

    await t.test("applies every SDK migration in an isolated schema", async () => {
      const migrations = (await readdir(new URL("../src/migrations/", import.meta.url))).filter((name) => name.endsWith(".sql"));
      const [{ count }] = await store!.sql<{ count: number }[]>`select count(*)::int as count from fxbot_migrations`;
      assert.equal(count, migrations.length);
      assert.equal(store!.backedUp, false);
    });

    await t.test("provider save, update, and get round-trip model IDs and store an empty list as NULL", async () => {
      const record = {
        id: newId(),
        kind: "test-provider",
        name: "Test provider",
        baseUrl: null,
        model: "",
        contextWindow: null,
        teamId: null,
        fields: { label: "disposable" },
        modelIds: ["cerebras/inkling-small", "test/model"],
      };
      await store!.providers.save(record);
      assert.deepEqual((await store!.providers.get(record.id))?.modelIds, record.modelIds);

      assert.equal(await store!.providers.update({ ...record, name: "Updated provider", modelIds: [] }), true);
      const updated = await store!.providers.get(record.id);
      assert.equal(updated?.name, "Updated provider");
      assert.equal(updated?.modelIds, null);

      const replacedModelIds = ["test/model-updated"];
      assert.equal(await store!.providers.update({ ...record, name: "Updated provider", modelIds: replacedModelIds }), true);
      assert.deepEqual((await store!.providers.get(record.id))?.modelIds, replacedModelIds);

      const empty = { ...record, id: newId(), name: "Empty model list", modelIds: [] };
      await store!.providers.save(empty);
      assert.equal((await store!.providers.get(empty.id))?.modelIds, null);
    });

    await t.test("rotateSecrets re-seals provider and plugin values under the new key", async () => {
      const providerId = newId();
      const pluginId = newId();
      const oldKey = randomBytes(32);
      const newKey = randomBytes(32);
      await store!.providers.save({
        id: providerId,
        kind: "test-provider",
        name: "Secret rotation fixture",
        baseUrl: null,
        model: "",
        contextWindow: null,
        teamId: null,
        fields: {},
        modelIds: null,
      });
      await store!.plugins.create({
        id: pluginId,
        kind: "package",
        name: "secret-rotation-fixture",
        source: { local: "test" },
        config: {},
        approvedHash: "test",
        enabled: false,
        bots: "all",
        allowed: null,
        status: null,
      });

      await createSecrets(store!.sql, oldKey).put(providerId, { apiKey: "provider-test-key" });
      await createSecrets(store!.sql, oldKey, "plugin_secrets").put(pluginId, { token: "plugin-test-token" });

      assert.equal(await rotateSecrets({ databaseUrl: scopedUrl!, from: oldKey, to: newKey }), 2);
      assert.deepEqual(await createSecrets(store!.sql, newKey).get(providerId), { apiKey: "provider-test-key" });
      assert.deepEqual(await createSecrets(store!.sql, newKey, "plugin_secrets").get(pluginId), { token: "plugin-test-token" });
    });

    await t.test("plugin SQL client runs with its own schema in search_path", async () => {
      const folder = path.join(dataDir, "plugin");
      await mkdir(folder, { recursive: true });
      await writeFile(
        path.join(folder, "plugin.json"),
        JSON.stringify({ name: pluginName, extensions: { "sh.fxbot": { server: "server.mjs", settings: [] } } }),
      );
      await writeFile(
        path.join(folder, "server.mjs"),
        [
          "export default async function (api) {",
          "  await api.sql`create table schema_probe (schema_name text not null)`;",
          "  await api.sql`insert into schema_probe values (current_schema())`;",
          "}",
        ].join("\n"),
      );

      fxbot = await createFxbot({
        databaseUrl: scopedUrl!,
        secretKey: randomBytes(32),
        dataDir,
        backupsDir: path.join(dataDir, "backups"),
        pluginDirs: [folder],
        version: "0.17.0",
        syncRegistry: false,
      });
      const plugin = (await store!.plugins.list()).find((entry) => entry.name === pluginName);
      assert.ok(plugin, "local plugin should be registered");
      const [{ schema_name: actualSchema }] = await sql.unsafe(`select schema_name from "${pluginSchema}".schema_probe`);
      assert.equal(actualSchema, pluginSchema);
      await fxbot.plugins.remove(plugin.id);
    });

    await t.test("a terminated transaction connection returns its database error", async (context) => {
      if (postgresMajor < 4) {
        context.skip(
          "postgres.js 3 emits a late null-write TypeError after backend termination; this regression runs after PR #2 upgrades the driver.",
        );
        return;
      }

      const failure = await store!.sql
        .begin(async (tx) => {
          const [{ pid }] = await tx<{ pid: number }[]>`select pg_backend_pid() as pid`;
          const [{ terminated }] = await store!.sql<{ terminated: boolean }[]>`select pg_terminate_backend(${pid}) as terminated`;
          assert.equal(terminated, true);
          await tx`select 1`;
        })
        .then(
          () => null,
          (error: unknown) => error,
        );

      assert.ok(failure instanceof Error, "transaction should reject after its backend is terminated");
      assert.doesNotMatch(failure.message, /Cannot (?:read|set) properties of (?:null|undefined)/i);
      const details = `${failure.message} ${failure.cause instanceof Error ? failure.cause.message : String(failure.cause ?? "")}`;
      assert.match(details, /57P01|CONNECTION_CLOSED|terminat|connection closed|connection terminated|ECONNRESET|EPIPE/i);
      await new Promise<void>((resolve) => setImmediate(resolve));
      await new Promise<void>((resolve) => setTimeout(resolve, 50));
    });
  } finally {
    if (fxbot) await fxbot.close();
    if (store) await store.close();
    if (scopedUrl) await sql.unsafe(`drop schema if exists "${pluginSchema}" cascade`).catch(() => {});
    await sql.unsafe(`drop schema if exists "${scope}" cascade`).catch(() => {});
    await sql.end({ timeout: 5 });
    await rm(dataDir, { recursive: true, force: true });
  }
});
