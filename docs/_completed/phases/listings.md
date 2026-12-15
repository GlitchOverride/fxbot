# Listings: fxbot's own plugins, and everyone else's

Anyone can write a plugin and get it listed in fxbot. Labels in search show who made each one and what fxbot checked.

- **Three labels, everywhere a plugin shows:**
  - **Official:** fxbot's own, from fxbot's repository.
  - **Listed:** someone else's plugin, skill, or MCP server, from their own repository or server. It's on fxbot's list because they asked. fxbot hasn't reviewed its code.
  - **Unlisted:** everything else: GitHub's MCP registry, the MCP Registry, skills.sh, and any repository or address. These stay behind the switch on **Browse**, as they do today.
- **Browse shows Official and Listed** in a section each, every card with its label. A Listed plugin's page says so in one line, next to **Read**.
- **Getting listed is a pull request** by the plugin's maker that adds an entry to one of fxbot's lists. A workflow checks the entry and who asked. The owner merges it to `main`, and every fxbot sees it within the hour, as fxbot.sh publishes the lists.
- **Guides for plugin authors:** how to make a plugin's repository, publish it, and get it listed, and what a listing promises.

Status: planned on 2026-12-14 at the owner's word, and built on 2026-12-15 on release/0.16.0, to `7c06f54`, not pushed: see [What the build changed](#what-the-build-changed). Researched the same day against fxbot's release/0.16.0 at `02d8101`, the references in the [research directive](../../research-directive.md), every one of them by 2026-12-15, and other plugin catalogs (dated below).

## What the owner asked

"I want people to write and publish plugins, but maybe not "vetted" ones or "official" ones from us. So there are 2 trust categories. Official, and user listings.

The install location of official are typically from the fxbot repo, install location from untrusted but listed (not vetted) are other peoples repos etc...

Which means people need guidance on how to create a plugin repo and how to get their plugin listed.

We do need a search capability that clearly flags untrusted/trusted. Listings controlled in our registry with flags so we could allow these folks to add their listings but its clear flag of 1st class plugin vs 1st class outside developer plugin vs 3rd party listing and such... (like mcp servers)." (2026-12-14)

This came after three outside pull requests in two days:
- [#27](https://github.com/iammrduncan/fxbot/pull/27) adds a developer's own security product as one of fxbot's plugins, in this repository.
- [#28](https://github.com/iammrduncan/fxbot/pull/28) lets bots search fxbot's lists and ask the owner to install from them.
- [#29](https://github.com/iammrduncan/fxbot/pull/29) adds a developer's own hosted MCP server to fxbot's list of picks.

Two of the three ask to be listed. Today, a listing reads as fxbot's word for it.

## 0. Core or plugin

**Core, with no change to the plugin API.**
- **What it changes is core's own:** the lists in `@fxbot/sdk` (`packages/sdk/src/*-registry.json`, read in `registry.ts`), the cards `addons.search` returns, the gate that keeps unlisted plugins out (`allowed()`, `packages/sdk/src/index.ts:1406`), and the **Plugins** screen. A plugin can't relabel the screen it's added from.
- **Nothing new runs.** No table, no migration, and no request: an entry's label comes from the list it's on and where it lives, worked out when the list is read.
- **Where each part goes:** the labels and the lists in `@fxbot/sdk` (`registry.ts`, `types.ts`, `plugin-fit.ts`, one line of `index.ts`), the sections and badges in `packages/ui`, and nothing in `packages/server`: `GET /api/plugins` and the search route pass the SDK's answers through as they are (`packages/server/src/index.ts:227`, `:235`), so the new field reaches the page with them.
- **The rest is outside the app:** a check script in `scripts/`, the site's plugin directory, and the docs.

## 1. Research

### fxbot today

- **Three lists, all "picks":** `plugins-registry.json` (20 plugins, every one in this repository, and `essentials`), `mcp-registry.json` (alphaXiv and Keiro, made by others), and `skills-registry.json` (three skills, by Anthropic, HumanLayer, and Matt Pocock). Each release ships them, and fxbot.sh publishes them on every push to `main`. Every install reads them from there each hour (`FXBOT_LISTS_URL`, default `https://fxbot.sh`), and keeps the last copy when a read fails ([addons](../_completed/phases/addons.md#sources-packagessdksrcregistryts)).
- **Browse shows one section, "fxbot's picks",** with every entry from the three lists, each tagged **fxbot** (`packages/ui/src/plugins-page.tsx:138`). Nothing tells the owner that alphaXiv isn't fxbot's.
- **Everything else is behind "Show unvetted plugins":** GitHub's MCP registry, **Search everything** in the MCP Registry, skills.sh, and **From GitHub**, any repository with a `plugin.json`. With the switch off, fxbot asks none of those, and `allowed()` refuses to add anything that isn't on a list. The setting is `unvetted` (`packages/sdk/src/types.ts:53`).
- **Labels today are sources, not trust:** `from` is `fxbot`, `github`, or `official` on a card (`RegistryFrom`, `types.ts:396`), shown as "fxbot", "GitHub registry", or "Official registry" (`packages/ui/src/mcp-add.tsx:33`). "Official" there means the MCP Registry, which is unmoderated.
- **Installs are pinned and read first:** a package's page shows each file under **Read**, **Add** pins the commit the page showed, and **Update available** shows what changed before the owner moves ([plugins](../_completed/phases/plugins.md)). That's the same for any repository.
- **A takedown exists already, by name:** a line in `plugin-breaks.json` with `plugin` and `below` makes those versions **Unsupported** on every install within the hour, and they stop running (`packages/sdk/src/plugin-fit.ts:5`). It matches the plugin's name alone.
- **Authors are already told to ask for a listing.** [Write a plugin](../../packages/website/src/content/docs/sdk/how-to/write-a-plugin.md), step 8, ends: "To ask for a place in fxbot's own list, open a pull request that adds it to `packages/sdk/src/plugins-registry.json`." #27 and #29 did that.
- **The site's plugin directory** (`/plugins/`, `packages/website/src/plugins.ts`) shows every entry of the three lists as "the plugins fxbot vets". It reads the README and files only of plugins in this repository.
- **Old installs read the lists too.** A 0.15.0 fxbot shows every entry under `plugins`, `servers`, and `skills` as one of fxbot's picks, and its `allowed()` lets it in with the switch off. It refuses a published MCP list that has no `servers` array (`registry.ts:194`), and ignores keys it doesn't know.

### The references

Read on 2026-12-14, from each project's repository and docs.

- **herdr is the closest:** any public GitHub repository with the topic `herdr-plugin` and a valid `herdr-plugin.toml` is listed, by an index that refreshes every 30 minutes and leaves out forks, archived repositories, and broken manifests. Nobody reviews it. The page says so above the list: "Listings aren't reviewed by Herdr, so install at your own discretion." with "Trust guidance →", and the docs: "A listing means a repository tagged itself, not that Herdr vetted it." Each listing links its exact folder and records its commit. Installing prints a preview of every command it will run, and needs `--yes` when nobody's there to answer ([marketplace](https://github.com/herdrdev/herdr/blob/main/docs/next/website/src/content/docs/marketplace.mdx), [herdr.dev/plugins](https://herdr.dev/plugins/)). It has no Official badge, and no way to report a listing.
- **Pi has no labels at all:** any npm package with the keyword `pi-package` shows in its gallery, about 5,500 of them, installed by an exact version, tag, or commit, or unpinned. Each card has a **report** link to an issue form with three reasons: "Malicious or unsafe behavior", "Impersonation", and "Trademark / TOS Violations". The warning is in the docs only: "Extensions run with your full system permissions and can execute arbitrary code. Only install from sources you trust." ([packages](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/packages.md), [pi.dev/packages](https://pi.dev/packages))
- **eve's "official" means reviewed, not made by eve:** its registry, `eve.dev/r`, lists outside vendors' extensions (Browserbase, Kernel, Sanity) after a pull request that starts with an issue and the maintainers' agreement. Only items from it may run setup steps: anything else gets "Setup flows are currently supported only for official eve registry items." Search groups results under each source's name, with no badge. Its `registry view` prints "Official eve registry" for every item, an outside one too, read in its code and not run ([registry.ts](https://github.com/vercel/eve/blob/main/packages/eve/src/cli/commands/registry.ts), [CONTRIBUTING](https://github.com/vercel/eve/blob/main/CONTRIBUTING.md)). That's the mistake to avoid: a label worked out apart from the install.
- **Claude Code works the tier out from where a marketplace comes from:** Official, Community, and "Third-party: Every other marketplace". Official names are reserved, and taken only from `github.com/anthropics/`: anything else under them fails with "Marketplace is registered from an untrusted source". Its community catalog pins each entry to a commit, and it "refuses to install a different commit". Only official marketplaces update themselves. Every marketplace shows the same warning, "Plugins can run code on your computer, with access to your files and shell. Make sure you trust a plugin before installing…", and "Most of what it lists comes from partners and other authors rather than from Anthropic" ([security](https://code.claude.com/docs/en/plugins/security.md), [marketplaces](https://code.claude.com/docs/en/plugins/anthropic-marketplaces.md)).
- **Grok Bot lists only partners it reviewed,** each update reviewed too, and sends everyone else to a community directory elsewhere. A plugin's page says "by Slack" and "Published by Slack" ([overview](https://docs.grok.com/grok-bot/overview), [marketplace security](https://cursor.com/help/security-and-privacy/marketplace-security.md)).
- **OpenBot lists only vendors its deployment stands behind,** "so adding one is a review of that vendor". Others come by URL, labeled by their host, and their tools are treated as writes ([MCP by URL](https://github.com/CopilotKit/OpenBot/blob/main/docs/plugins/mcp-by-url.md)).
- **fx has no catalog.** Skills come from any source and show it, and a project's MCP servers wait for `/trust`, which shows "the command it will run, or the URL" ([skills](https://fx.sh/docs/capabilities/skills.md), [MCP](https://fx.sh/docs/capabilities/mcp.md)).
- **The MCP Registry proves names, not code:** `io.github.<user>` by a GitHub sign-in, an organization's by its Owner role, and a domain by DNS or HTTP. "Consumers should assume minimal-to-no moderation." A removed entry is kept, marked `deleted` ([moderation policy](https://github.com/modelcontextprotocol/registry/blob/main/docs/modelcontextprotocol-io/moderation-policy.mdx)).

- **The Herdr app has a gallery of its own,** for layouts and mods, not the TUI's plugins: public repositories tagged `herdr-layout` or `herdr-mod` appear "within the hour", under **Community** and **Examples** (herdrdev's own) tabs. It says "Mods aren't reviewed by Herdr: your agent reads every file before it adds one", and "Mods are trusted code, not sandboxed extensions." herdr-core and Herdr mobile have no extensions ([gallery](https://herdr.dev/gallery), [herdr-app](https://github.com/herdrdev/herdr-app)).
- **OpenMausBot shares bots, teams, and skills as templates:** **Publish** opens a pull request on a community repository, and an import shows a review screen. Its code has two trust levels: from a file, skills arrive switched off, routines paused, and connections off; from the owner's organization, they arrive on, and the bot says where it came from: "From Sales desk 1.3.0 · Acme Partners", or "Withdrawn by <publisher>" ([team sharing](https://github.com/milind-soni/OpenMausBot/blob/main/docs/team-sharing.md)).
- **agent-browser's plugins are local programs** added by `agent-browser plugin add <pkg|owner/repo>`, with no catalog: "Plugins remain trusted local executables." Its skills are on skills.sh, whose **Official** tab means "skills from the companies and organizations that build the technology", another meaning of the word, beside a table of security audits by outside scanners ([plugins](https://agent-browser.dev/plugins)).
- **Hex asks before a config reaches the network or runs a program,** listing the hosts and programs, and the approval "is pinned to a hash of every file the config loaded: any edit asks again" ([transforms](https://anoma.ly/hex/docs/transforms)). It has no catalog.
- **OpenDuet** runs on OpenBot's catalog, "First-party only, and the list is frozen in code." **OpenDots** adds MCP servers by URL ("Only add servers you trust"), each tool that isn't read-only on **Ask first**. **openmuse, agent-desktop, fx0, and durable-harness** have no catalog and nothing outside developers publish to it.

Not checked: whether `pi install` asks before installing, what Grok Build's publish form asks, what Anthropic's directory review covers, and the Herdr gallery's and OpenMausBot's import screens, read in docs and code only.

### Other catalogs

Read on 2026-12-14.

- **Home Assistant has the same three tiers,** since its Marketplace (HACS, built in since 2026.11): core, the default catalog, and custom repositories added by link. It says: "Everything in the Marketplace is made by the community. It is not tested, audited, or supported by the Home Assistant project." The default catalog is a JSON array of `owner/repo`, added by a pull request that only the repository's owner or a major contributor may open, checked by CI: a release exists, an OSI license, the owner, sorted JSON. Installs follow GitHub releases, and updates aren't reviewed. A takedown is data: a `removed` file, with `critical` for harm ([include](https://hacs.xyz/docs/publish/include), [removal](https://hacs.xyz/docs/publish/remove), [2026.11](https://www.home-assistant.io/blog/2026/11/04/release-202611/)).
- **Obsidian reviewed only a plugin's first submission,** a pull request to a JSON list, and never its updates, until May 2026. Now every version is scanned automatically, and one that fails leaves search within 24 hours. Its **Official** label means "made by the plugin or theme's original creators", and only staff set it. Community plugins wait behind **Turn on community plugins** ([future of plugins](https://obsidian.md/blog/future-of-plugins/), [directory](https://obsidian.md/help/community-directory)).
- **Zed and Raycast review every update:** Zed pins each extension to a commit, as a git submodule, and every bump is a pull request "held to the same standards as new submissions", with one extension a PR, three open at most, and closing after three weeks without a reply. First feedback takes weeks to months ([publishing](https://github.com/zed-industries/zed/tree/main/docs/src/extensions/publishing), [Raycast](https://developers.raycast.com/basics/publish-an-extension)). Safe, and a staff's work.
- **Docker's Official Images** pin a repository and commit per tag in a text file, and each change is a reviewed pull request. Verified Publisher is a paid program. Everything else has no badge ([trusted content](https://docs.docker.com/docker-hub/image-library/trusted-content/)).
- **VS Code asks once per publisher:** "Do you trust the publisher "{0}"?", with "{0} has verified ownership of {domain}" or "{0} is **not** verified", and "Visual Studio Code has no control over the behavior of third-party extensions…", then **Trust Publisher & Install**. A verified publisher proved a domain by DNS after six months listed ([publishing](https://code.visualstudio.com/api/working-with-extensions/publishing-extension), [source](https://github.com/microsoft/vscode/blob/main/src/vs/workbench/services/extensionManagement/common/extensionManagementService.ts)).
- **Homebrew trusts its own taps,** and since 6.0.0, another tap needs `brew trust`, since "Code in a tap can run with your user's privileges" ([Tap Trust](https://docs.brew.sh/Tap-Trust)).
- **Backstage lists plugins by a file each,** added by pull request and checked in CI, with `Core Feature` in a section of its own. A script marks one `inactive` after a year with no release, then hides it ([directory](https://github.com/backstage/backstage/blob/master/docs/plugins/add-to-directory.md), [audit](https://github.com/backstage/backstage/blob/master/docs/plugins/plugin-directory-audit.md)).
- **The MCP Registry doesn't check that a server's name owns its address:** "It does **not** verify that you control the remote URL." GitHub's MCP registry is curated by hand, by email, with no published criteria ([authentication](https://github.com/modelcontextprotocol/registry/blob/main/docs/modelcontextprotocol-io/authentication.mdx)).

Not checked: what Docker shows for a community image, what HACS shows for a critical removal, and whether Obsidian turns off a plugin already installed when a version fails.

## 2. Key takeaways

- **Work the label out from where the plugin comes from, in code.** Claude Code takes official names only from Anthropic's own GitHub. eve's view labels an outside item official, because its label and its install are worked out apart. fxbot's Official is an entry under `plugins` whose repository is fxbot's own, checked where the card is made, so a list can't call anything else Official.
- **Labels say who made it and what was checked, never that it's safe.** Obsidian's Official means "made by the original creators", Home Assistant's notice says "not tested, audited, or supported". This is also the owner's rule for fxbot's site.
- **One sentence, the same everywhere.** herdr's "Listings aren't reviewed by Herdr", its app's "Mods aren't reviewed by Herdr", and Claude Code's single warning. fxbot's: "fxbot hasn't reviewed its code."
- **"Official" means different things elsewhere:** reviewed by the project (eve, Claude Code), made by the original creators (Obsidian, skills.sh), or the MCP Registry. fxbot's means made by fxbot, and the MCP Registry's own label stops saying "Official" in fxbot.
- **Say where an installed plugin came from, after it's added too,** as OpenMausBot's "From Sales desk 1.3.0 · Acme Partners" does. fxbot's Installed rows carry the label.
- **A cheap listing is a JSON entry and CI that checks it, with the owner only merging.** Home Assistant, Backstage, and Obsidian before 2026. Reviewing every update, as Zed, Raycast, and Docker do, takes a staff.
- **Say plainly that updates aren't reviewed.** Home Assistant and old Obsidian follow the developer's releases. fxbot already pins what the owner saw and shows each update before it moves, so each fxbot's owner reviews, not fxbot.
- **The person who asks should own what's listed.** Home Assistant takes only the owner or a major contributor. The MCP Registry proves names by GitHub account and domain. A check of the pull request's author against the repository costs one API call.
- **A way to report a listing,** on every listed page: Pi's form has three reasons.
- **A takedown is data, read by every install.** Home Assistant's `removed` file, the MCP Registry's `deleted`. fxbot has `plugin-breaks.json`, which stops a plugin within the hour.
- **Old lists stay readable.** Every fxbot reads the published lists, so a new kind of entry goes under a key old releases don't read.

## 3. Implementation

### The three labels

| Label | What it is | Where it comes from | Shown |
| --- | --- | --- | --- |
| **Official** | fxbot's own | a `plugins` entry: a package in this repository | by default, first |
| **Listed** | someone else's, on fxbot's list because they asked | a `listed` entry in any of the three lists | by default, after Official |
| **Unlisted** | anything else | GitHub's registry, the MCP Registry, skills.sh, a repository, an address | with **Show unlisted plugins** on |

A label says who made a plugin and what fxbot checked, nothing more. Official is what fxbot's own releases carry. Listed is a listing fxbot checked, not code it reviewed. Neither is a promise about what a plugin does.

### The lists: a `listed` key

Each list file keeps its key for Official entries and gains `listed`, an array in the same entry format:

```jsonc
{ "essentials": [...], "plugins": [ /* Official: in this repository */ ], "listed": [ /* everyone else's packages */ ] }
{ "servers": [], "listed": [ /* MCP servers, server.json entries */ ] }
{ "skills": [], "listed": [ /* skills */ ] }
```

- **A new key keeps old installs honest.** A 0.15.0 fxbot reads only `plugins`, `servers`, and `skills`, and would show anything there as fxbot's pick. It never sees `listed`, so a listing can't pass as fxbot's on an install that hasn't updated. `servers` stays, empty, since an old fxbot refuses a list without it.
- **alphaXiv, Keiro, and the three skills move to `listed`.** On an old fxbot they leave Browse. Those added stay added.
- **Official is only `plugins`, and only in this repository.** `registry.ts` labels a `plugins` entry Official only if its `repo` is `iammrduncan/fxbot`, and one that isn't is dropped and logged, so no copy of the lists can call another repository's plugin Official. The check script refuses it before it's merged. MCP servers and skills have no Official entries today.
- **Each listed entry adds `by`:** the GitHub account that asked for it, from the pull request. The directory shows it, and it's who the owner writes to about the listing.

`registry.ts` reads `listed` from the shipped files and from each hourly copy, as it reads the rest (about 25 lines). A listed MCP entry is saved in `registry_entries` under the source `fxbot`, as today, marked in its own `_meta` (`sh.fxbot/listing`), so `lookup` and search find it with no new source and no migration.

### Cards and installed plugins carry their label

- **`tier: "official" | "listed" | "unlisted"`** on `PackageCard`, `SkillCard`, and `McpCard` (`packages/sdk/src/types.ts`), set where the card is made: `searchPackages`, `searchSkills`, `cardOf`. Cards from GitHub's registry, the MCP Registry, and skills.sh are `unlisted`.
- **An installed plugin's label is worked out from its source and today's list:** a package from this repository on the list is Official, one on `listed` is Listed, and anything else is Unlisted, a checkout's folder included. So a plugin taken off the list shows **Unlisted** within the hour, and keeps running.
- **`allowed()` takes Listed entries** with the switch off, as the owner decided, and refuses Unlisted, as it refuses unvetted plugins today. Its message changes to "This plugin isn't on fxbot's list. To add it, turn on Show unlisted plugins in Plugins, on Browse."
- **The setting keeps its name, `unvetted`,** so nothing migrates. Only the words change.

### Browse and a plugin's page

- **Essentials** stays at the top. It's all Official.
- **Official**, a section: what's left of fxbot's own plugins, each with an **Official** badge (`default` variant).
- **Listed**, a section below it: "Plugins, skills, and MCP servers other people made and asked to list. fxbot hasn't reviewed their code." Each card has a **Listed** badge (`outline`), what it carries, and who made it: a repository's owner, or a server's domain.
- **Show unlisted plugins**, the switch, renamed from "Show unvetted plugins", with its sections as today, each card **Unlisted** and its source: GitHub's registry, MCP Registry, skills.sh, or GitHub.
- **Search** filters each section, as it does now, so a word finds an Official plugin above a Listed one.
- **A Listed plugin's page** says, beside **Read**: "Made by <maker>. fxbot hasn't reviewed its code." with **Report**, a link to the report form. **Add** works as it does for Official. Its **Update to** page says the same, since fxbot doesn't review updates either. An Unlisted page says, as now, that fxbot doesn't vet it, in new words: "Not on fxbot's list. Read what it does before you add it."
- **An Official plugin's page** says "Made by fxbot." in the same place.
- **Installed** shows the badge on each row, so the owner sees at a glance what isn't fxbot's.
- **"Official registry" becomes "MCP Registry"** in `fromLabel` and `fromText` (`packages/ui/src/mcp-add.tsx:33`), so "Official" means one thing. The value `official` in `RegistryFrom` stays.

### The site's plugin directory

- `/plugins/` shows the same two sections, Official and Listed, with the same badges and the same sentence. A Listed plugin's page shows who made it, who asked for the listing (`by`), and its repository, and says fxbot hasn't reviewed its code.
- The intro stops saying "the plugins fxbot vets".
- A Listed package's page has no README or file list, as now for any repository but this one.

### How a developer gets listed

1. **They publish their plugin in their own public repository**, as the new guide says, and add it to their own fxbot from **From GitHub** to try it.
2. **They open a pull request against `main`** that adds one entry to `listed` in the right list, with `by` set to their GitHub account.
3. **A workflow runs `scripts/check-listings.mjs`** on it (below), and says what to fix. Only a listing its maker asked for passes.
4. **The owner merges it.** fxbot.sh deploys from `main`, so every fxbot reads it within the hour. No release. The open release branch takes `main`'s lists when it's next merged, so the next release ships them.

Listing PRs go to `main` because the lists are the site's, like a page of docs, and a listing shouldn't wait for a release. Code still goes to the release branch.

### The check script

`scripts/check-listings.mjs`, about 180 lines, with Node and `gh`, no dependencies. It reads the three lists and says, for each entry or for a pull request's:
- **Only a list changed:** a listing pull request changes one list file, and nothing else.
- **Format:** the entry passes the same checks `registry.ts` makes. One that fails would be dropped silently by every fxbot.
- **Names:** no two entries share a name, and no Listed package takes an Official one's name or one in `essentials`.
- **Official:** every `plugins` entry is in this repository.
- **A package:** its repository is public, `plugin.json` is at `path`, its `name` is the entry's, and its `minFxbot` is no newer than the next release. Code without `minFxbot` fails, as `check-plugins.mjs` fails it for fxbot's own. A repository with no license is a warning.
- **A skill:** `SKILL.md` is at its folder, with a `name` and a `description`.
- **An MCP server:** it has a remote over `https`. Its namespace is a domain that its remote's host is in, or `io.github.<by>`, as the MCP Registry checks names. A server with only `packages` fails, since fxbot doesn't run one.
- **Its maker asked:** with `--pr`, the pull request's author is `by`, and made what it lists:
  - **A package or a skill:** the author owns its repository, is a public member of the organization that does, or is among its top five contributors, as Home Assistant takes "the owner or a major contributor".
  - **An MCP server:** the MCP Registry has it under the same name, since the registry proved its namespace, or its `repository` passes the check above. A server with neither fails, and its maker publishes it to the MCP Registry first.
  - **The owner's own pull requests pass,** since the owner may list anything, as alphaXiv and Keiro were.
- **The entry's links answer:** its repository, `websiteUrl`, and remote. A remote that answers 401 is fine.
- **Stale:** a repository with no push in a year, or archived, is a warning, run over the whole list now and then, as Backstage's audit does.

It reads files from `raw.githubusercontent.com`, which doesn't count against GitHub's API limit, and calls the API a few times a repository, for its owner, license, archived state, last push, and contributors. It runs no code from the repository.

**A workflow runs it on each pull request that changes a list,** `.github/workflows/check-listings.yml`, so an author sees what to fix before the owner looks:
- on `pull_request`, for changes to the three list files, with `permissions: contents: read` and no secrets
- it runs the script as it is on `main`, and reads the pull request's lists as data, so a pull request can't change the check that checks it
- it passes or fails, with the script's sentences in its log, and writes nothing to the pull request
- the owner can run the same check with `node scripts/check-listings.mjs --pr <number>`

A pull request can change a workflow too, and GitHub runs the one in the pull request. So the check helps an author, and the owner's merge is still the gate: a pull request that changes more than its list isn't a listing, whatever its check says.

It's the repository's first check on pull requests. `AGENTS.md`'s "There is no test suite or CI" gains "except the check on listing pull requests".

### Delisting and takedowns

- **Delisting:** the owner removes the entry on `main`. Within the hour, Browse stops showing it, and installed copies show **Unlisted** and keep running.
- **A takedown, for a plugin that does harm:** a line in `plugin-breaks.json` makes it **Unsupported** on every fxbot within the hour, so it stops. A line gains an optional `repo`, so it stops only that repository's plugin of that name, not someone else's with the same name. An old fxbot ignores `repo` and stops any plugin of that name, which is the safe way to be wrong. About 5 lines in `plugin-fit.ts`.
- **The policy says when:** code that does what its listing doesn't say, takes data it doesn't need, or attacks anyone; a listing that pretends to be someone else's; a repository or server that's gone; a plugin that hasn't run on a current fxbot for two releases. The owner decides, and says why in the commit.
- **Reports come by an issue form,** `.github/ISSUE_TEMPLATE/report-a-listing.yml`: the listing's name, a reason (it does harm, it pretends to be someone else, it's broken or gone, something else), and what happened. **Report** on a Listed page opens it with the name filled in.
- **Listing pull requests follow Zed's rules,** so they stay cheap: one entry a pull request, and one left three weeks without an answer to the owner's question is closed.

### Guides

By [Diátaxis](https://diataxis.fr), in the SDK's pages and the user's:
- **Publish a plugin** (`sdk/how-to/publish-a-plugin.md`, new): a plugin's repository from the first commit to its first update: where `plugin.json` goes, the files fxbot reads, building `page.js` and committing it, `minFxbot`, a README and a license, trying it from **From GitHub**, how owners get updates (they see **Update available**, read what changed, and choose), and how to ask for a listing, for a package, a skill, or an MCP server. Step 8 of **Write a plugin** points here.
- **Listings** (`sdk/reference/listings.md`, new): the three labels and what each means, each list's entry format, what the check script checks, what it doesn't, and the delisting policy.
- **Add a plugin** (`docs/how-to/add-a-plugin.md`): the labels, the two sections, **Show unlisted plugins**, and what to read before adding a Listed plugin.
- **Security** (`docs/explanation/security.md`) and **Core and plugins**: "vetted" becomes the labels. They describe what fxbot checks, not what a plugin is safe to do.
- **`CONTRIBUTING.md`**, new, at the root, short: fixes are welcome on the open release branch; a change to core starts with an issue, since the owner plans it first; a plugin lives in its author's repository; to list it, see Publish a plugin.
- **`CHANGELOG.md`**, under Unreleased.

### The pull requests that started this

- **#29, Perspective Connect,** becomes a `listed` entry once this is on `main`, if its maker publishes it to the MCP Registry under `com.perspectiveconnect`, or the owner lists it. Its namespace already matches its host. Old releases never show it.
- **#27, SpudGuard,** moves to its maker's own repository, and asks for a `listed` entry there. Its code, docs page, and phase doc leave this repository.
- **#28, bots that request plugins,** is a change to core, and waits on its own plan. See Later.

### Later, not in this phase

- **Bots searching the lists** ([#28](https://github.com/iammrduncan/fxbot/pull/28)): when it's built, a bot's results carry the same label, and the owner's card says it.
- **Listed plugins by commit:** a listing could name a tag or commit, so a listed plugin's updates go through a pull request too. Raycast and Zed do this, and it costs a review per update.
- **A listing form** that opens the pull request for someone who doesn't use git.

### Size

| Part | Lines |
| --- | --- |
| SDK: `listed` in the three lists, `tier` on cards and installed plugins, Official only from this repository, `allowed()`, a break's `repo` | about 65 |
| UI: the two sections, badges, the line and **Report** on a page, the switch's words, Installed's badges | about 75 |
| Site: the directory's sections and badges | about 40 |
| `scripts/check-listings.mjs` | about 180 |
| The workflow | about 30 |
| The lists: alphaXiv, Keiro, and the skills moved to `listed` | about 10 |
| The report form | about 30 |
| Docs: two new pages, five changed, `CONTRIBUTING.md` | about 300 |

What it costs an owner: nothing. No request, no table, and no new code runs. The lists grow by what's listed, a few hundred bytes each.

What it costs the owner of fxbot: a listing PR is one entry and the script's answer, a few minutes to read. Updates to a listed plugin cost nothing, since its maker ships them and each fxbot's owner reads them.

## 4. Checklist

**The bound:**
- **Size:** about 400 lines of code, and the docs.
- **Checked** in a browser on a disposable fxbot on another port, and against a 0.15.0 fxbot reading the new lists. Don't let a headless browser save the time zone (block `PATCH /api/settings`).
- **Out of scope:** the ideas for later, above.

**M1. The lists and the SDK**
- [x] `listed` in each list file, read from the shipped copy and each hourly copy. `servers` stays, empty.
- [x] alphaXiv, Keiro, and the three skills move to `listed`, each with `by`.
- [x] `tier` on every card, and on each installed plugin, worked out from its source and today's list.
- [x] A published `plugins` entry outside this repository is dropped and logged, never Official.
- [x] `allowed()` takes Listed with the switch off, refuses Unlisted, and says so in the new words.
- [x] A `plugin-breaks.json` line takes an optional `repo`, and stops only that repository's plugin.
- [x] `npm run typecheck` passes.

**M2. Browse and the pages**
- [x] Browse shows Essentials, Official, and Listed, each card with its badge, and search filters each.
- [x] A Listed plugin's, server's, and skill's page says "Made by <maker>. fxbot hasn't reviewed its code." beside **Read**, with **Report**, and **Add** adds it with the switch off. Its **Update to** page says the same. An Official page says "Made by fxbot."
- [x] **Report** opens the issue form with the listing's name filled in.
- [x] **Show unlisted plugins** shows the rest, each **Unlisted**, with its source. "Official registry" reads "MCP Registry" everywhere.
- [x] Installed shows each plugin's badge. A plugin taken off the published list shows **Unlisted** after the next hourly read, and keeps running.
- [x] `npm run build` passes. Look at Browse on a phone's width and a desktop's, light and dark.

**M3. Old installs**
- [x] A 0.15.0 fxbot pointed at the new lists (`FXBOT_LISTS_URL` at a local copy) shows only fxbot's own plugins as picks, no Listed entry, and keeps working.
- [x] A new fxbot with an old copy of the lists (no `listed`) shows Official only, and no error.

**M4. The site**
- [x] `/plugins/` shows Official and Listed with badges. A Listed page shows its maker, `by`, and repository, and the sentence.
- [x] `npm run build-site` passes, links included.

**M5. The check script**
- [x] `node scripts/check-listings.mjs` passes on the lists as they are.
- [x] It fails, with a sentence that says what to fix: an Official entry outside this repository, a name taken twice, a `plugin.json` whose name differs, code with no `minFxbot`, a server with no https remote, a namespace its host isn't in.
- [x] It fails a listing whose author didn't make it: a repository they don't own or contribute to, or an MCP server that isn't in the MCP Registry under its name and has no repository of theirs. It passes the owner's.
- [x] `--pr 29` reads #29's entry and author with `gh`, and reports on it, moved to `listed`.
- [x] The workflow runs on a pull request in a fork that changes a list, with the script from `main`: a pull request that also edits the script is checked by `main`'s. It runs on nothing else. *Its steps checked locally, and its first run on GitHub on 2026-12-15: see the build notes.*

**M6. The guides**
- [x] Publish a plugin, Listings, Add a plugin, Security, Core and plugins, Write a plugin's step 8, `CONTRIBUTING.md`, `AGENTS.md`'s line on CI, and the changelog, as above.
- [x] No page calls anything "vetted", or says a label makes a plugin safe.
- [x] `npm run build-site` and `git diff --check` pass, and the new files are looked at too.

## 5. Open questions

Decided by the owner on 2026-12-14, in the question tool:

1. **The labels:** Official, Listed, and Unlisted. alphaXiv, Keiro, and the three skills become Listed. *Not chosen:* splitting Listed by whether the person who asked made it, or keeping a Picks label for outside things the owner recommends.
2. **What Browse shows with the switch off:** Official and Listed, each labeled. Unlisted sources stay behind the switch, which also keeps fxbot from asking those registries. *Not chosen:* Official only, or everything labeled with no switch.
3. **How to get listed:** a pull request to the list, checked by a script, merged by the owner. *Not chosen:* a separate repository for listings, or an issue form.
4. **Adding a Listed plugin:** its label, and one line beside **Read**. **Add** works as for Official. *Not chosen:* a confirmation before **Add**, or the label alone. The line was asked as "Listed by <owner>…", and reads "Made by <maker>…" here, since the research says labels should name who made it.
5. **Who may ask for a listing:** its maker only, checked by the pull request's author. The owner may list anything. *Not chosen:* anyone, with who asked shown.
6. **Where a listing merges:** `main`, live within the hour, and the release branch picks it up from `main`. Code still goes to the release branch. *Not chosen:* the release branch, shipping with the next release.
7. **Where the check runs:** a workflow on pull requests that change a list, and locally. *Not chosen:* locally only.
8. **What authors start from:** the guide alone. *Not chosen:* a template repository, or an example folder in this one.

## What the build changed

Built on `release/0.16.0`: the lists and the SDK (`3d1265e`), the app (`bb4ed2d`), the site's directory (`940c375`), the check, its workflow, and the report form (`faedd14`), the guides (`a818f5e`), and the screenshots (`7c06f54`). Core, as planned, with no migration.

- **The setting stays `unvetted`.** Only the app's words changed, to **Show unlisted plugins**, so an app or a script that sets it keeps working.
- **A label is worked out, never stored.** `tier` comes from where a plugin was added from and the list now, through `registry.tiered`, on every SDK call that returns a plugin: `list`, `add`, `update`, `change`, `setSecrets`, `forBot`, and `configure`. A plugin from `FXBOT_PLUGIN_DIRS`, and a server a package brought, have none.
- **The maker's line sits at the top of a plugin's page,** above what it carries and **Read**, with its badge inside the sentence. Decision 4 put it beside **Read**, but on a phone's width a badge beside the line wrapped onto a line of its own.
- **An entry under an old key from another repository is dropped, with a line in the log,** as planned, so no copy of the lists at `FXBOT_LISTS_URL` can make a plugin Official. Essentials, and the docs pages a card links to, come from Official entries only.
- **A server's maker is its domain,** in the app and on the site: alphaXiv's page says "Made by alphaxiv.org", where its reversed name read "org.alphaxiv". The site's page for a Listed entry says who asked, when that isn't its maker: "Made by X, and listed at the request of Y".
- **The check compares a pull request with its merge base,** not with the tip of `main`, so a branch that's behind isn't blamed for what changed on `main` since, and a problem the lists already had isn't reported as the pull request's. It's 189 lines, with no dependencies. The workflow runs `main`'s copy, with read access only.
- **Size:** about 650 lines of code added and 140 taken out, against about 400 planned: the check is 189 of them, and the labels reach five screens.

Checked:

- **M1 and M2,** on a disposable fxbot on another port: Postgres on a tmpfs, a stand-in for fxbot.sh that served the lists, and headless Chromium, with `PATCH /api/settings` blocked. With the switch off, a listed skill and a listed package were added, and an unlisted one was refused, in the new words. A package taken off the served list showed **Unlisted** at the next read, a restart in place of the hour, and kept running. A takedown line for another repository changed nothing, and one for its own repository made it **Unsupported**, with the line's words. A search for "kei" showed web under Official and Keiro under Listed. **Report** opened the form with the name filled in. Browse, Installed, a Listed server's page, an Official package's page, and an Unlisted one were seen at a desktop's width in light and a phone's in dark, with no page errors.
- **The Update to page,** on a second disposable fxbot: a listed package, skill, and server each set back a commit or a version, so each showed **Update available**. Each one's **Update to** panel showed its Listed line, "Made by iammrduncan.", "Made by humanlayer.", and "Made by keirolabs.cloud.", each with **Report**, at a desktop's width in light and a phone's in dark, with no page errors.
- **M3:** fxbot 0.15.0, from a worktree at `v0.15.0`, read the new lists. Browse showed fxbot's 20 own packages and no servers or skills, a listed skill and package it had added kept running, and its health said ok. A new fxbot reading lists with no `listed` showed Official only, with a line in the log for each entry dropped.
- **M4 and M6:** `npm run build-site` passes, with 18,698 links in 146 pages. No page of the docs or the app says "vetted" now: only the changelog's past releases, the README's lines for earlier phases, and their phase docs do.
- **M5:** the script passes the lists as they are: 25 entries, one worth a look, since anthropics/skills has no license. 13 cases on a clone, run as the workflow runs it. Each of these failed with a sentence that says what to fix: an Official entry from another repository, a name taken twice, a `plugin.json` with another name, code with no `minFxbot`, a server with no https remote, one that runs as a program, a namespace its host isn't in, a repository the author doesn't own or contribute to, a server not in the MCP Registry, a change outside the list, and two entries at once. The owner's listing of someone else's skill passed, and so did a maker's of their own. `--pr 29` says its entry is under `servers`, needs `by`, and isn't in the MCP Registry under its name.
- **The workflow, checked locally.** Its pinned actions are the commits GitHub tags checkout v7.0.1 and setup-node v7.1.0. Parsed, it runs on `pull_request` alone, into `main`, when one of the three lists changes, for a pull request from a fork, with read access only. Its run step, as written, ran on a clone whose `main` is this branch: on the merge commit of a pull request that added a listing with no `by` and also made the script pass everything, `main`'s copy failed it with three things to fix, among them "This pull request changes scripts/check-listings.mjs too". The pull request's own copy exited 0.
- **The workflow on GitHub,** run once 0.16.0 was on `main`, as the owner decided on 2026-12-15: a fork of fxbot under the owner's account opened [#30](https://github.com/iammrduncan/fxbot/pull/30), which adds a plugin under `listed` whose repository doesn't exist. The check ran in 13 seconds with `main`'s script and failed, with "To fix: listing-check-test: shadowcodex/no-such-fxbot-plugin isn't a public repository on GitHub." and "1 entry checked, new or changed: 1 to fix." in its log. The pull request was closed unmerged, and its branch deleted.
- **Screenshots:** `npm run shots -- plugins` rewrote the four Plugins shots, which show the Official section and its badges.

#29, a remote MCP server, still targets `release/0.16.0`. To be listed, it moves to `main`, under `listed` with `by`, once its server is in the MCP Registry under its name.

**Fixed before 0.16.0, from the release's review (2026-12-15):** a Listed MCP server's card on **Browse** named its maker as its namespace, such as `io.github.alice`, where its page said `alice`. The card uses the page's `makerOf` now.
