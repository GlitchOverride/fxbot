import { execFileSync } from "node:child_process";
import { readFile, stat, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { ESLint } from "eslint";
import * as prettier from "prettier";

const root = resolve(import.meta.dirname, "..");
const [mode, ...args] = process.argv.slice(2);
const allowedModes = new Set(["lint", "format", "format:check"]);

if (!allowedModes.has(mode)) throw new Error(`Usage: node scripts/changed-files.mjs ${[...allowedModes].join("|")} [--base <ref>]`);

let base = process.env.FXBOT_BASE_REF || "origin/release/0.17.0";
while (args.length) {
  const argument = args.shift();
  if (argument === "--base" && args.length) base = args.shift();
  else if (argument.startsWith("--base=")) base = argument.slice("--base=".length);
  else throw new Error(`Unknown option: ${argument}`);
}

function git(args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
}

function paths(output) {
  return output.split("\0").filter(Boolean);
}

async function isFile(file) {
  try {
    return (await stat(resolve(root, file))).isFile();
  } catch {
    return false;
  }
}

const mergeBase = git(["merge-base", base, "HEAD"]).trim();
const committed = paths(git(["diff", "--name-only", "--no-renames", "-z", mergeBase, "HEAD", "--"]));
const local = paths(git(["diff", "--name-only", "--no-renames", "-z", "HEAD", "--"]));
const untracked = paths(git(["ls-files", "--others", "--exclude-standard", "-z", "--"]));
const candidates = [...new Set([...committed, ...local, ...untracked])];
const files = [];

for (const file of candidates) if (await isFile(file)) files.push(file);

async function lintChanged() {
  const lintRoots = /^(?:packages\/|deploy\/app\/|scripts\/|plugins\/)/;
  const lintExtension = /\.(?:js|mjs|cjs|jsx|ts|tsx|mts|cts)$/i;
  const lintFiles = files.filter((file) => lintExtension.test(file) && (lintRoots.test(file) || !file.includes("/")));
  if (!lintFiles.length) {
    console.log("No changed JavaScript or TypeScript files to lint.");
    return;
  }

  const eslint = new ESLint({ cwd: root });
  const results = [];
  for (const file of lintFiles) {
    const filePath = resolve(root, file);
    if (await eslint.isPathIgnored(filePath)) continue;
    results.push(...(await eslint.lintText(await readFile(filePath, "utf8"), { filePath })));
  }
  const formatter = await eslint.loadFormatter("stylish");
  const output = formatter.format(results);
  if (output) process.stdout.write(output);
  if (results.some((result) => result.errorCount || result.fatalErrorCount)) process.exitCode = 1;
  else console.log(`Linted ${results.length} changed file${results.length === 1 ? "" : "s"}.`);
}

async function formatChanged() {
  const formattedFiles = [];
  for (const file of files) {
    const filePath = resolve(root, file);
    const info = await prettier.getFileInfo(filePath, { ignorePath: resolve(root, ".prettierignore") });
    if (!info.ignored && info.inferredParser) formattedFiles.push({ file, filePath });
  }

  if (!formattedFiles.length) {
    console.log("No changed Prettier-supported files.");
    return;
  }

  const unformatted = [];
  const changed = [];
  for (const { file, filePath } of formattedFiles) {
    const source = await readFile(filePath, "utf8");
    const config = (await prettier.resolveConfig(filePath)) ?? {};
    const formatted = await prettier.format(source, { ...config, filepath: filePath });
    if (source === formatted) continue;
    if (mode === "format") {
      await writeFile(filePath, formatted);
      changed.push(file);
    } else unformatted.push(file);
  }

  if (mode === "format") console.log(`Formatted ${changed.length} changed file${changed.length === 1 ? "" : "s"}.`);
  else if (unformatted.length) {
    console.error(`Prettier check failed for:\n${unformatted.map((file) => `  ${file}`).join("\n")}`);
    process.exitCode = 1;
  } else console.log(`Checked ${formattedFiles.length} changed file${formattedFiles.length === 1 ? "" : "s"}.`);
}

if (mode === "lint") await lintChanged();
else await formatChanged();
