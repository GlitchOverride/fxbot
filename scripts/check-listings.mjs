// Checks fxbot's three lists, or a pull request's change to one, before a listing goes live (docs/_completed/phases/listings.md):
// the format every fxbot reads, names, Official only in this repository, what each plugin, skill, or MCP server is
// where its entry says, that its maker asked, and that its links answer. It reads files and GitHub's API, and runs no
// code from any repository. Node 22 and nothing else; `gh` for --pr.
//
//   node scripts/check-listings.mjs                      every entry in this checkout's lists
//   node scripts/check-listings.mjs --pr <number>        a pull request: its files, its new entry, and its author
//   node scripts/check-listings.mjs --base <ref> --head <ref> --author <login>    the same from git, as the workflow runs it
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const own = "iammrduncan/fxbot";
// Who may list anything: fxbot's owner, as alphaXiv and Keiro were.
const owners = ["shadowcodex"];
const lists = { plugins: "packages/sdk/src/plugins-registry.json", servers: "packages/sdk/src/mcp-registry.json", skills: "packages/sdk/src/skills-registry.json" };
const fields = { plugins: ["name", "description", "repo", "path", "by"], servers: ["server", "by"], skills: ["id", "source", "skillId", "name", "description", "by"] };
const root = new URL("../", import.meta.url);
const arg = (name) => (process.argv.includes(`--${name}`) ? process.argv[process.argv.indexOf(`--${name}`) + 1] : undefined);
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
const sameRepo = (url) => typeof url === "string" && url.replace(/^https:\/\/github\.com\//, "").replace(/\/+$/, "").toLowerCase() === own;
const fail = [];
const warn = [];

// Where the lists come from: this checkout, a git ref, or a pull request's commit on GitHub. Each reads a path.
let head = async (path) => readFileSync(new URL(path, root), "utf8");
let base, author, changed;
if (arg("pr")) {
  const pr = JSON.parse(execFileSync("gh", ["pr", "view", arg("pr"), "--repo", own, "--json", "author,headRefOid,headRepository,headRepositoryOwner,baseRefName,files"], { encoding: "utf8" }));
  author = pr.author.login;
  changed = pr.files.map((f) => f.path);
  head = raw(`${pr.headRepositoryOwner.login}/${pr.headRepository.name}`, pr.headRefOid);
  // Its own change, as GitHub shows it: from where it left its base branch, not the branch's tip since.
  const from = execFileSync("gh", ["api", `repos/${own}/compare/${pr.baseRefName}...${pr.headRepositoryOwner.login}:${pr.headRefOid}`, "-q", ".merge_base_commit.sha"], { encoding: "utf8" }).trim();
  base = raw(own, from);
  console.log(`#${arg("pr")}, from ${author}, into ${pr.baseRefName}.`);
} else if (arg("head")) {
  const from = git("merge-base", arg("base"), arg("head")).trim();
  head = async (path) => git("show", `${arg("head")}:${path}`);
  base = async (path) => git("show", `${from}:${path}`);
  author = arg("author");
  changed = git("diff", "--name-only", `${arg("base")}...${arg("head")}`).split("\n").filter(Boolean);
}
function raw(repo, ref) {
  return async (path) => {
    const res = await fetch(`https://raw.githubusercontent.com/${repo}/${ref}/${path}`);
    if (!res.ok) throw new Error(`${path} at ${ref}: HTTP ${res.status}`);
    return res.text();
  };
}

// GitHub's API, signed in when a token is at hand, since a runner shares its address with many others.
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || (() => { try { return execFileSync("gh", ["auth", "token"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return ""; } })();
const asked = new Map();
function api(path) {
  if (!asked.has(path)) asked.set(path, fetch(`https://api.github.com/${path}`, { headers: { accept: "application/vnd.github+json", ...(token ? { authorization: `Bearer ${token}` } : {}) } }).then(async (res) => ({ status: res.status, body: res.status === 204 ? null : await res.json().catch(() => null) })));
  return asked.get(path);
}
const answers = (url, ok) => fetch(url, { redirect: "follow", signal: AbortSignal.timeout(15000) }).then((res) => ok(res.status), () => false);
const older = (a, b) => { const [x, y] = [a, b].map((v) => v.split(/[.-]/).slice(0, 3).map(Number)); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };

// Each list, as entries with the key they're under, the name the app and the report form use, and the page the site
// gives them.
// The base's lists are only compared with, so their problems aren't reported.
async function entriesOf(read, report = fail) {
  const out = [];
  for (const [kind, path] of Object.entries(lists)) {
    let page;
    try { page = JSON.parse(await read(path)); } catch (error) { report.push(`${path} isn't JSON fxbot can read: ${error.message}`); continue; }
    if (!Array.isArray(page[kind])) report.push(`${path} needs "${kind}", even empty: fxbot 0.15.0 and older refuse the list without it.`);
    if (page.listed !== undefined && !Array.isArray(page.listed)) report.push(`${path}: "listed" is a list of entries.`);
    for (const key of [kind, "listed"]) for (const entry of Array.isArray(page[key]) ? page[key] : []) {
      const name = kind === "plugins" ? entry?.name : kind === "servers" ? entry?.server?.name : entry?.id;
      const slug = kind === "plugins" ? entry?.name : kind === "servers" ? String(entry?.server?.name).split("/")[1] : entry?.skillId;
      out.push({ kind, key, entry, name: String(name), slug, path, text: `${key} ${JSON.stringify(entry)}` });
    }
    if (kind === "plugins") out.essentials = page.essentials ?? [];
  }
  return out;
}

const entries = await entriesOf(head);
const before = base ? await entriesOf(base, []).catch(() => []) : undefined;
const was = new Map(before?.map((e) => [`${e.kind}:${e.name}`, e.text]) ?? []);
const checked = before ? entries.filter((e) => was.get(`${e.kind}:${e.name}`) !== e.text) : entries;
const gone = before?.filter((e) => !entries.some((n) => n.kind === e.kind && n.name === e.name)) ?? [];

if (changed) {
  const others = changed.filter((path) => !Object.values(lists).includes(path));
  if (others.length) fail.push(`This pull request changes ${others.join(", ")} too. A listing changes one list file and nothing else: open the rest as a pull request of its own.`);
  if (changed.filter((path) => Object.values(lists).includes(path)).length > 1) fail.push("This pull request changes more than one list. A listing adds one entry to one list.");
  if (checked.length > 1) fail.push(`This pull request adds or changes ${checked.length} entries (${checked.map((e) => e.name).join(", ")}). A listing pull request adds one.`);
  if (gone.length && !owners.includes(author)) warn.push(`It takes ${gone.map((e) => e.name).join(", ")} off the list, which is the owner's to decide.`);
}

// The names fxbot and the site tell entries apart by.
const seen = new Map();
for (const e of entries) {
  const taken = seen.get(`${e.kind}:${e.name}`) ?? seen.get(`page:${e.slug}`);
  if (taken) fail.push(`${e.name}: ${taken === e.name ? "another entry has this name" : `its page, /plugins/${e.slug}/, is ${taken}'s`}. Pick another name.`);
  else if (e.kind === "plugins" && e.key === "listed" && entries.essentials.includes(e.name)) fail.push(`${e.name} is the name of one of fxbot's essentials. Pick another name.`);
  seen.set(`${e.kind}:${e.name}`, e.name);
  seen.set(`page:${e.slug}`, e.name);
}

// The latest release, and the next, which a listed plugin's minFxbot may not be above.
const latest = (await api(`repos/${own}/releases/latest`)).body?.tag_name?.replace(/^v/, "");
const next = latest && latest.replace(/^(\d+)\.(\d+)\..*$/, (_, a, b) => `${a}.${Number(b) + 1}.0`);

for (const e of checked) {
  const { entry, kind } = e;
  const say = (list, text) => list.push(`${e.name}: ${text}`);
  const repo = kind === "plugins" ? entry.repo : kind === "skills" ? entry.source : entry.server?.repository?.url?.match(/^https:\/\/github\.com\/([^/]+\/[^/]+?)(?:\.git)?\/?$/)?.[1];
  const official = e.key !== "listed";
  // The format fxbot reads, which drops an entry that fails it without a word.
  const valid =
    kind === "plugins" ? typeof entry.name === "string" && typeof entry.description === "string" && /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/.test(entry.repo) && (entry.path === undefined || typeof entry.path === "string")
    : kind === "skills" ? /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}\/[A-Za-z0-9._-]{1,100}$/.test(entry.id) && entry.id === `${entry.source}/${entry.skillId}` && typeof entry.name === "string"
    : typeof entry.server?.name === "string" && /^[A-Za-z0-9.-]+\/[A-Za-z0-9._-]+$/.test(entry.server.name) && typeof entry.server.version === "string";
  if (!valid) { say(fail, `isn't in the format fxbot reads, so every fxbot would leave it out. See ${e.path}'s other entries.`); continue; }
  if (official && !sameRepo(repo)) say(fail, `is under "${e.key}", which is for fxbot's own plugins, from its repository. Move it to "listed" in the same file.`);
  if (!official && sameRepo(repo)) say(fail, `is in fxbot's own repository, so it goes under "${kind}", not "listed".`);
  if (!official || !sameRepo(repo)) {
    if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(entry.by ?? "")) say(fail, `needs "by": the GitHub account asking for the listing.`);
    const extra = Object.keys(entry).filter((key) => !fields[kind].includes(key));
    if (extra.length) say(fail, `has ${extra.join(", ")}, which a listing doesn't take. Leave ${extra.length > 1 ? "them" : "it"} out.`);
  }
  const at = sameRepo(repo) ? head : raw(repo, "HEAD");
  const info = repo && !sameRepo(repo) ? await api(`repos/${repo}`) : undefined;
  if (info && info.status !== 200) { say(fail, `${repo} isn't a public repository on GitHub.`); continue; }
  if (info?.body.archived) say(warn, `${repo} is archived.`);
  if (info && Date.now() - Date.parse(info.body.pushed_at) > 365 * 864e5) say(warn, `${repo} has had no push in a year.`);
  if (info && !info.body.license && kind !== "servers") say(warn, `${repo} has no license, so others may not be free to use it.`);

  if (kind === "plugins") {
    const manifest = await at(`${entry.path ? `${entry.path}/` : ""}plugin.json`).then(JSON.parse, () => null);
    if (!manifest) say(fail, `has no plugin.json at ${entry.path || "the root of"} ${repo}. Set "path" to its folder.`);
    else {
      const fx = manifest.extensions?.["sh.fxbot"] ?? {};
      if (manifest.name !== entry.name) say(fail, `its plugin.json says its name is ${manifest.name}. The entry's name is plugin.json's.`);
      if ((fx.server || fx.page) && !fx.minFxbot) say(fail, `has code and no minFxbot in plugin.json. Set it to the oldest fxbot it runs on.`);
      else if (!official && fx.minFxbot && next && older(fx.minFxbot, next) > 0) say(fail, `says minFxbot ${fx.minFxbot}, past fxbot's next release, ${next}.`);
    }
  } else if (kind === "skills") {
    // As `npx skills` finds it: a SKILL.md up to 5 folders deep, named for the skill, or in a folder that is.
    const tree = (await api(`repos/${repo}/git/trees/HEAD?recursive=1`)).body?.tree ?? [];
    const found = tree.map((f) => f.path).filter((p) => (p === "SKILL.md" || p.endsWith("/SKILL.md")) && p.split("/").length <= 6);
    const texts = await Promise.all(found.map((p) => at(p).catch(() => "")));
    const field = (text, name) => new RegExp(`^${name}:\\s*["']?([^"'\\r\\n]*?)["']?\\s*$`, "m").exec(text.slice(0, 2000))?.[1];
    const i = [found.findIndex((p, j) => field(texts[j], "name") === entry.skillId), found.findIndex((p) => (p.split("/").slice(-2, -1)[0] || repo.split("/")[1]) === entry.skillId)].find((j) => j >= 0);
    if (i === undefined) say(fail, `${repo} has no SKILL.md named ${entry.skillId}, or in a folder of that name.`);
    else if (!field(texts[i], "name") || !/^description:\s*\S/m.test(texts[i].slice(0, 4000))) say(fail, `its ${found[i]} needs a name and a description at its top.`);
  } else {
    const remote = entry.server.remotes?.find((r) => r.type === "streamable-http" || r.type === "sse");
    const namespace = entry.server.name.split("/")[0];
    const domain = namespace.includes(".") && !namespace.startsWith("io.github.") ? namespace.split(".").reverse().join(".") : undefined;
    if (!remote || !/^https:\/\//.test(remote.url)) say(fail, entry.server.packages?.length ? "runs as a program on the machine, which fxbot doesn't add. It needs a remote over https." : "needs a remote over https, streamable-http or sse.");
    else {
      const host = new URL(remote.url).hostname;
      if (!(domain && (host === domain || host.endsWith(`.${domain}`))) && namespace.toLowerCase() !== `io.github.${String(entry.by).toLowerCase()}`)
        say(fail, `its namespace, ${namespace}, ${domain ? `names ${domain}, and its server is at ${host}` : "names no domain"}. Name it for a domain its server is on, reversed, or io.github.<your account>, as the MCP Registry does.`);
      if (!(await answers(remote.url, (s) => s !== 404 && s !== 410 && s < 500))) say(fail, `its server, ${remote.url}, doesn't answer.`);
    }
    if (entry.server.websiteUrl && !(await answers(entry.server.websiteUrl, (s) => s < 400))) say(fail, `its websiteUrl, ${entry.server.websiteUrl}, doesn't answer.`);
  }

  // That its maker asked: the pull request's author is `by`, and made it. The owner may list anything.
  if (author && !owners.includes(author)) {
    if (entry.by && entry.by.toLowerCase() !== author.toLowerCase()) say(fail, `says "by": "${entry.by}", but ${author} opened this pull request. Its maker asks for a listing, with "by" set to their own account.`);
    else {
      const made = async (repo) => {
        const owner = (await api(`repos/${repo}`)).body?.owner;
        if (!owner) return false;
        if (owner.login.toLowerCase() === author.toLowerCase()) return true;
        if (owner.type === "Organization" && (await api(`orgs/${owner.login}/public_members/${author}`)).status === 204) return true;
        return ((await api(`repos/${repo}/contributors?per_page=5`)).body ?? []).some((c) => c.login?.toLowerCase() === author.toLowerCase());
      };
      const inRegistry = kind === "servers" && (await answers(`https://registry.modelcontextprotocol.io/v0.1/servers/${encodeURIComponent(entry.server.name)}/versions/latest`, (s) => s === 200));
      if (!inRegistry && !(repo && (await made(repo))))
        say(fail, kind === "servers"
          ? `isn't in the MCP Registry under ${entry.server.name}, and has no repository of ${author}'s. Publish it to the MCP Registry first, which checks its namespace is yours.`
          : `${author} doesn't own ${repo}, isn't a public member of the organization that does, and isn't one of its top five contributors. Its maker asks for its listing.`);
    }
  }
}

for (const line of fail) console.error(`To fix: ${line}`);
for (const line of warn) console.error(`Worth a look: ${line}`);
console.log(`${checked.length} ${checked.length === 1 ? "entry" : "entries"} checked${before ? ", new or changed" : ""}: ${fail.length ? `${fail.length} to fix` : "nothing to fix"}${warn.length ? `, ${warn.length} worth a look` : ""}.`);
process.exit(fail.length ? 1 : 0);
