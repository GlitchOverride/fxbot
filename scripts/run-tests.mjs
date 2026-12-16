import { spawnSync } from "node:child_process";
import { readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { disposableDatabaseUrl } from "../packages/sdk/test/database-url.ts";

const root = resolve(import.meta.dirname, "..");
const mode = process.argv[2];
if (mode !== "unit" && mode !== "db") throw new Error("Usage: node scripts/run-tests.mjs unit|db");
if (mode === "db") disposableDatabaseUrl();

async function testFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true }).catch((error) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  const nested = await Promise.all(entries.map((entry) => (entry.isDirectory() ? testFiles(resolve(directory, entry.name)) : Promise.resolve([]))));
  return [...entries.filter((entry) => entry.isFile()).map((entry) => resolve(directory, entry.name)), ...nested.flat()];
}

const packages = await readdir(resolve(root, "packages"), { withFileTypes: true });
const discovered = (
  await Promise.all(packages.filter((entry) => entry.isDirectory()).map((entry) => testFiles(resolve(root, "packages", entry.name, "test"))))
).flat();
const tests = discovered
  .filter((file) => file.endsWith(".test.ts"))
  .filter((file) => (mode === "db") === file.endsWith(".db.test.ts"))
  .sort();

if (!tests.length) {
  console.log(`No ${mode === "db" ? "database " : "unit "}tests found.`);
} else {
  const result = spawnSync(process.execPath, ["--test", ...tests], { cwd: root, env: process.env, stdio: "inherit" });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}
