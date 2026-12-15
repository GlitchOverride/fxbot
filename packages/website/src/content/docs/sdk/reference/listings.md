---
title: "Listings"
description: "fxbot's three lists, of plugins, MCP servers, and skills, and the label each plugin carries: Official, Listed, or Unlisted. Each list's entry format, what the check on a listing checks and doesn't, and when a listing comes off. To ask for one: Publish a plugin."
---

fxbot's three lists, of plugins, MCP servers, and skills, and the label each plugin carries: **Official**, **Listed**, or **Unlisted**. Each list's entry format, what the check on a listing checks and doesn't, and when a listing comes off. To ask for one: [Publish a plugin](/sdk/how-to/publish-a-plugin/). Since 0.16.0.

## The labels

| Label | What it is | Where it comes from | On Browse |
| --- | --- | --- | --- |
| **Official** | fxbot's own | an entry under `plugins` (or `servers` or `skills`), in fxbot's repository | by default, first |
| **Listed** | someone else's, listed because its maker asked | an entry under `listed`, in its maker's repository | by default, after Official |
| **Unlisted** | anything else | GitHub's MCP registry, the MCP Registry, skills.sh, any repository, an address | with **Show unlisted plugins** on |

A label says who made a plugin and what fxbot checked, not what the plugin does. fxbot's releases carry its Official plugins. A Listed plugin's code, and each update to it, come from its maker's repository, and nobody at fxbot reviews them.

An installed plugin's label comes from where it was added from and the list now, so one taken off the list shows **Unlisted** within the hour. A plugin from a folder in `FXBOT_PLUGIN_DIRS` has none. In the SDK and the HTTP API it's `tier` on each plugin and each card: `"official"`, `"listed"`, or `"unlisted"`.

## The lists

Each is a file in `packages/sdk/src/`, which every release ships and [fxbot.sh](https://fxbot.sh) publishes on each push to `main`. Every fxbot reads fxbot.sh's copy every hour, or the copy at `FXBOT_LISTS_URL`.

| File | Official | Listed |
| --- | --- | --- |
| `plugins-registry.json` | `plugins`, and `essentials`, the names Essentials offers | `listed` |
| `mcp-registry.json` | `servers`, which stays, empty, since fxbot 0.15.0 and older refuse a list without it | `listed` |
| `skills-registry.json` | `skills` | `listed` |

fxbot 0.15.0 and older read only the first key, and show what's there as fxbot's own. They never read `listed`, so a listing never shows on them. An entry under the first key from any repository but fxbot's is left out, with a line in the log, so no copy of a list can label another repository's plugin Official.

### A plugin's entry

| Field | What it is |
| --- | --- |
| `name` | Its `plugin.json` name |
| `description` | One sentence: what it does |
| `repo` | Its GitHub repository, `owner/repo` |
| `path` | Its folder in the repository, if it isn't the root |
| `by` | The GitHub account that asked for the listing |

### A skill's entry

| Field | What it is |
| --- | --- |
| `id` | `source` and `skillId`, as `owner/repo/skill` |
| `source` | Its GitHub repository, `owner/repo` |
| `skillId` | Its `SKILL.md`'s `name`, or its folder's |
| `name` | The name **Browse** shows |
| `description` | One sentence: what it's for |
| `by` | The GitHub account that asked for the listing |

### A server's entry

`by`, the GitHub account that asked for the listing, and `server`, as the [MCP Registry](https://registry.modelcontextprotocol.io) writes it: `name`, `title`, `description`, `version`, `websiteUrl`, `repository`, and `remotes`. fxbot adds only a remote over https, `streamable-http` or `sse`, and a remote's `headers` say what key it takes.

## The check

`node scripts/check-listings.mjs` checks every entry on the lists. With `--pr <number>`, it checks a pull request's new entry and its author, through `gh`. With `--base <ref> --head <ref> --author <login>`, it does the same from git. A workflow runs `main`'s copy on each pull request from a fork into `main` that changes a list, with read-only access, and writes nothing back. A problem is a sentence that says what to fix, and fails the check. A warning doesn't.

| It checks | How |
| --- | --- |
| Only a list changed | A listing changes one list file, by one entry |
| Format | The entry is one fxbot reads. fxbot leaves out one it can't, without a word |
| Names | No two entries share a name or a page on fxbot.sh, and none takes the name of one of the essentials |
| Official | Entries under the first key are in fxbot's repository, and those under `listed` aren't |
| A plugin | Its repository is public, `plugin.json` is at `path` with the entry's name, and code has a `minFxbot`, no later than fxbot's next release |
| A skill | Its repository has a `SKILL.md` for it, with a `name` and a `description` |
| A server | It has a remote over https, and its namespace is a domain its remote's host is in, or `io.github.<by>` |
| Its maker asked | The author is `by`. For a plugin or a skill, the author owns its repository, is a public member of the organization that does, or is one of its top five contributors. For a server, the MCP Registry has it under the same name, or its repository passes the same test. fxbot's owner may list anything |
| Links | Its server and `websiteUrl` answer. A server that answers 401 does |
| Warnings | A repository with no license, archived, or with no push in a year |

It doesn't read or run a plugin's code, try a server's tools, or follow what a plugin does after it's listed. It reads files from GitHub and calls GitHub's API a few times an entry.

A pull request can change the workflow, and GitHub runs that copy, so the owner's merge is what lists a plugin, whatever the check says.

## Delisting and takedowns

- **Delisting:** fxbot's owner takes the entry off the list on `main`. Within the hour, **Browse** stops showing it, and installed copies show **Unlisted** and keep running.
- **A takedown:** a line in `plugin-breaks.json` with `plugin`, `below`, and `repo` makes that repository's plugin **Unsupported** on every fxbot within the hour, so it stops, as [Plugin API](/sdk/reference/plugin-api/#which-fxbot-it-runs-on) describes. A fxbot before 0.16.0 stops every plugin of that name.

A listing comes off when its code does what its listing doesn't say, takes data it doesn't need, or attacks anyone; when it pretends to be someone else's; when its repository or server is gone; or when it hasn't run on a current fxbot for two releases. The owner decides, and says why in the commit. Anyone can report one with **Report**, on its page in fxbot, or the [report form](https://github.com/iammrduncan/fxbot/issues/new?template=report-a-listing.yml).
