# console

A plugin for [fxbot](https://fxbot.sh): developer mode. A screen like a browser's console shows every event in fxbot as it happens, in words, with each model's tokens a second as its server timed them, how busy fxbot is, and the provider's rate limits.

Add it from **Plugins**, where fxbot's list has it. It runs inside fxbot: read its code there before you add it. It needs fxbot 0.16.0 or newer. See [Watch events in the console](https://fxbot.sh/docs/how-to/watch-events-in-the-console/).

## How it works

fxbot makes events only while a plugin listens with the `event` hook, and this is that plugin. They come from libfx's own hooks, for every turn, step, model call, tool call, permission check, MCP call, and journal write of a bot's chats, and from plugins: their log lines, what they `fx.emit`, such as Guard's `check` and Permissions' `card`, and their model requests through `fx.models.ask` and `fx.providers.fetch`. A model call's end carries its usage and speed: output tokens a second from the reply's `time_info`, which Cerebras sends, and as they reached fxbot.

The server keeps the newest 5,000 events in memory. The page asks for what's new each second, keeps up to 5,000 too, and plays each batch in at the pace its events happened, a burst as a cascade. Its button docks the screen at the right of every screen (`app.nav({ dock: true })`, fxbot 0.16.0), in a compact layout; full screen is `/console`.

| Route | What it does |
| --- | --- |
| `GET /api/plugins/console/events?after=<id>` | The events after that id, oldest first, up to 1,000: `{ run, events, last, kept, now }`. `run` changes when the plugin restarts, and the ids start over with fxbot. `now` is the server's clock, which the page's last minute runs by |

## Files

| File | What it is |
| --- | --- |
| `plugin.json` | The manifest |
| `fxbot/server.ts` | The events kept, and their route |
| `fxbot/page.jsx` | The screen: the events, the sources, the filter, and the speeds |
| `fxbot/page.js` | `page.jsx`, bundled |

## Build

`fxbot/page.js` is `fxbot/page.jsx` bundled with [rolldown](https://rolldown.rs), which comes with fxbot's packages. From this folder:

```sh
npx rolldown fxbot/page.jsx --format cjs -e react -e react/jsx-runtime -e @fxbot/app --file fxbot/page.js
```
