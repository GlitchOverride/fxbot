---
title: "Publish a plugin"
description: "Put a plugin in a repository of your own, so anyone can add it from GitHub and get your updates, then ask for a listing, so every fxbot's Browse shows it, labeled Listed. For a plugin with code, a skill, or a remote MCP server."
---

Put a plugin in a repository of your own, so anyone can add it from GitHub and get your updates, then ask for a listing, so every fxbot's **Browse** shows it, labeled **Listed**. For a plugin with code, a skill, or a remote MCP server. To write the plugin first, see [Write a plugin](/sdk/how-to/write-a-plugin/).

## 1. Lay out the repository

1. Make a public repository on GitHub. The plugin's folder is its root, or a folder in it when one repository holds several:

   ```text
   hello/
   ├── plugin.json
   ├── fxbot/
   │   ├── server.ts
   │   ├── page.jsx     what you write
   │   └── page.js      what fxbot runs, built from page.jsx
   ├── skills/<name>/SKILL.md
   ├── mcp.json
   ├── README.md
   └── LICENSE
   ```

   fxbot reads `plugin.json` and the paths it names, `skills/`, and `mcp.json`. It keeps text files only, up to 2 MiB each and 20 MB in all, and runs no build: [Plugin API](/sdk/reference/plugin-api/#the-folder) has every field.

2. Build `page.js` from `page.jsx`, as in [Add a page](/sdk/how-to/write-a-plugin/#3-add-a-page), and commit both. fxbot runs the committed `page.js`, and owners read it before they add it.
3. Set `minFxbot` in `plugin.json` to the oldest fxbot it runs on: [Say which fxbot it needs](/sdk/how-to/write-a-plugin/#7-say-which-fxbot-it-needs).
4. Write a README: what it does, what it needs, such as a key or another plugin, and what it sends where.
5. Add a license, so others may use it.

A skill on its own needs only its `SKILL.md`, with a `name` and a `description` at its top, anywhere up to 5 folders deep. A remote MCP server needs no repository here: its address is enough.

## 2. Try it from GitHub

1. Push the repository.
2. In your fxbot, open **Plugins**, choose **Browse**, and turn on **Show unlisted plugins**.
3. Under **From GitHub**, type `owner/repo`, or `owner/repo/folder`, and choose **Look**. Its page shows what an owner sees: its code, its settings, and what it needs. Choose **Add**.

It's labeled **Unlisted** until it's on fxbot's list.

## 3. Ship updates

Push a change to its files. Within the hour, every fxbot that has it marks it **Update available**. Its owner sees what changes, with the new code, and chooses **Update**. If the new code doesn't load, the old version keeps running. Raise `minFxbot` when you start using something newer: an older fxbot keeps the version it has.

## 4. Ask for a listing

A listing puts it on fxbot's list, so **Browse** shows it under **Listed** on every fxbot, with your name as its maker, and the [plugin directory](/plugins/) gives it a page. You ask for it: only its maker can.

1. Fork [fxbot](https://github.com/iammrduncan/fxbot), on a branch from `main`.
2. Add one entry to `listed` in the list for its kind, with `by` set to your GitHub account:

   - **A plugin with code**, in `packages/sdk/src/plugins-registry.json`. `name` is its `plugin.json` name, and `path` its folder, if it isn't the root:

     ```json
     { "name": "hello", "description": "Greets people by name.", "repo": "you/fxbot-hello", "by": "you" }
     ```

   - **A skill**, in `packages/sdk/src/skills-registry.json`. `id` is `source` and `skillId` together:

     ```json
     { "id": "you/skills/review", "source": "you/skills", "skillId": "review", "name": "review", "description": "Reviews a change for what breaks.", "by": "you" }
     ```

   - **A remote MCP server**, in `packages/sdk/src/mcp-registry.json`: `by`, and `server` as the [MCP Registry](https://registry.modelcontextprotocol.io) writes it, with a remote over https. Its name's namespace is a domain its server is on, reversed, or `io.github.<you>`:

     ```json
     {
       "by": "you",
       "server": {
         "name": "com.example/notes",
         "title": "Notes",
         "description": "Your notes, searched and written.",
         "version": "1.0.0",
         "websiteUrl": "https://example.com",
         "remotes": [{ "type": "streamable-http", "url": "https://mcp.example.com/mcp" }]
       }
     }
     ```

3. Run the check in your fork, from the branch, and fix what it says. `main` is the branch you started from:

   ```sh
   node scripts/check-listings.mjs --base main --head HEAD --author you
   ```

4. Open a pull request against `main` with that one entry and nothing else. A check runs on it with the same script, from `main`, and says what to fix in its log.

fxbot's owner reads it and merges it, or asks you something. One left three weeks without an answer is closed. Once it's merged, every fxbot shows it within the hour, with no release.

For a server, the check wants proof that it's yours: the MCP Registry has it under the same name, since the registry checks a namespace's owner, or its `repository` is one you own or contribute to. Publish it to the MCP Registry first if neither is true.

## When it goes differently

- **The check says "by" isn't you.** Only a plugin's maker asks for its listing. Ask them to open it.
- **The check says you didn't make it.** You need to own its repository, be a public member of the organization that does, or be one of its top five contributors. Make your membership public, or ask its maker.
- **The check says its name is taken.** Another plugin on the list, or one of fxbot's essentials, has that name. Rename it in `plugin.json` and the entry.
- **The check says its minFxbot is past the next release.** Lower it to the newest fxbot it needs, or wait for that release.
- **It's taken off the list.** Installed copies keep running, labeled **Unlisted**. [Listings](/sdk/reference/listings/#delisting-and-takedowns) says when that happens.

What each label means, the entry formats, and what the check does and doesn't check are in [Listings](/sdk/reference/listings/).
