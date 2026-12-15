# Developer console: every event in fxbot, and how fast each model answers

Developer mode for fxbot: a screen, like a browser's dev tools, that shows every event as it happens and the speed of every model call.

- **Every event, live:** each turn, step, model call, tool call, permission check, MCP call, and journal write of the bots' chats, and what plugins do: their log lines, Guard's checks, Permissions' cards, and their own model requests.
- **Picked by source:** a dropdown of the sources seen (`model`, `turn`, `tool`, `plugin.guard`, `plugin.permissions`, …), a filter, pause, clear, and each event's whole record on a click.
- **Speed as the server reports it:** for each source, bot, and model, tokens a second from the reply's `time_info`, which Cerebras sends, beside the speed fxbot saw, the first output's time, each call's time, and the last minute's calls and tokens.

Status: built on 2026-12-11, the day the owner asked, on release/0.16.0 (core `b2448d5`, the plugin `db65477`, Guard's and Permissions' events `a6fc56f`). The owner asked for it built at once, so this plan was written with the build: the choices in section 5 were made in the build and are marked so.

## What the owner asked

On 2026-12-11: "I need a developer mode on fxbot that allows me to see all events and filter by event. Then I can filter it by all the guard events and show throughput and tok/s output from them etc. I also want the same for main bot being able to see tokens per second of the bot. I'll likely run the guard and the main bot on cerebras. Events should allow me to drop down filter select event and see console (think like the dev console of google chrome etc) and I can see all events I select so I can select model, plugin.permissions, plugin.guard etc... (Should work since fxbot has a core event loop)."

Decided by the owner on 2026-12-11: "We want to show what the cerebras's server responds with." The speed is the server's, from `time_info`, not fxbot's own clock.

## 0. Core or plugin

A plugin, **console**, with the smallest seam in core ([Core or plugin](../../../CONVENTIONS.md#core-or-plugin)):

- **Core:** an `event` hook and `fx.emit` in the plugin API, fed by libfx's own event stream. Only core sees libfx's events and every plugin's requests, so a plugin can't make the stream itself. That's "what plugins plug into".
- **The plugin:** keeping events, the screen, and the speeds. Adding it is developer mode. While no plugin listens, core makes no events, so an owner who never adds it pays nothing.

## 1. Research

- **libfx has its own event stream,** as the owner said: `FxHooks` (`hooks?: FxHooks` on `createFxAgent` and `createFxEngine`, libfx 0.0.18's `types/libfx.d.cts`), "semantic observation", off by default. Its `onEvent` gets `turn.start`/`turn.end`, `step.*`, `model.start` (model, purpose, tools), `model.admitted`, `model.output_start`, `model.end` (usage, finish reason, generation id, error), `tool.start`/`tool.end`/`tool.result`, `permission.*`, `wait.*`, `mcp.*`, `delegation`, and `journal.*`, each with the session, turn, execution, step, and a timestamp. With `captureContent` it adds messages, tool arguments, and results. fxbot passed no hooks: its `onEvent` (providers.ts) is libfx's separate diagnostics, for transport errors.
- **What libfx doesn't carry:** a provider's own fields. Cerebras's replies carry `time_info` (`queue_time`, `prompt_time`, `completion_time`, `total_time`, in seconds) beside `usage`, in a whole reply and in a stream's last chunk. The Cerebras team's patch for Kimi Code computes tokens a second as completion tokens over `completion_time`. Guard's M0 measured one check at 1,684 tokens a second by the server and about 300 by the wall ([guard.md](guard.md)).
- **Where requests pass in core:** every agent's and engine's fetch is `send()` → `forBots()` in providers.ts, which knows each request's session from its key's tag (bot-tools.ts). A plugin's `fx.providers.fetch` is `providers.request()`, and `fx.models.ask` is `summarize()` on the provider's options.
- **The page:** a plugin screen is `app.route` and `app.nav` (as herdr's), with the app's components through `@fxbot/app`'s `ui`. A plugin's route can't stream through web pairing's bridge reliably, so the page polls.

## 2. Takeaways

- Build on libfx's hooks, not a second bus: every event the owner named, from the runtime that makes them.
- Read `time_info` from the reply as it streams past, change nothing, and join it to libfx's `model.end` by the reply's id (libfx's `generationId`), or the session's latest.
- Tag a plugin's requests by plugin in core, where the call comes in, so Guard's checks are `plugin.guard` without Guard saying so.
- Make nothing while nobody listens.

## 3. How

- **`packages/sdk/src/events.ts`:** `createEvents(whose)`: `hooks(from?)` for an agent or engine, mapping each libfx event to `{ id, at, source, type, bot, session, data }`, with `source` the type's first part, or `plugin.<name>`; the ms of turns, tools, and model calls, a model call's first output and model; `served(fetch)`, which reads a reply's `id`, `usage`, and `time_info` as libfx reads it; and `request(fetch, from)`, a plugin's request as a `model.request` or `request` event of its own. `speed.server` is completion tokens over `completion_time`, and `speed.wall` output tokens from the first output to the end.
- **providers.ts:** every agent's and engine's options get `hooks`, and their fetch `served()`. `request()` takes the plugin's name.
- **plugins.ts:** delivers each event to every running plugin with an `event` hook that's on for the event's bot, ignoring an event a listener makes as it hears one; a log line is a `log` event; `fx.emit`; and `fx.models.ask` and `fx.providers.fetch` pass the plugin's name.
- **index.ts:** makes the stream, with a session's bot from what's known.
- **plugins/console:** keeps 5,000 events in memory, `GET /events?after=<id>`; the screen polls each second.
- **Guard and Permissions** `fx.emit` each check and each card, with `fx.emit?.` so they still run on an older fxbot.

## 4. Checklist

- [x] Core turns on libfx's hooks for agents and engines, and makes nothing while no plugin listens.
- [x] A bot's model calls are `model` events for the bot, with usage, model, ms, first output, `time_info`, and both speeds.
- [x] A plugin's `fx.providers.fetch` and `fx.models.ask` are its own source, with the server's speed.
- [x] `fx.emit` and `fx.log` are events; a bad type is refused.
- [x] The console shows events live, picked by source, filtered, paused, cleared, and opened, with the speeds by source, bot, and model, in light and dark.
- [x] Guard's checks and Permissions' cards are events.
- [x] Docs: the how-to, the plugin API reference, the plugin's README, the changelog, fxbot's list.
- [x] On the owner's Cerebras demo: a bot's turn and a Guard check show the server's speed. (Human runs these; see the build notes.)

## 5. Decisions

Made in the build, since the owner asked for it built at once:

- **Developer mode is adding the plugin.** No switch in core: a plugin not added costs nothing.
- **No content.** Hooks run without `captureContent`: events carry names, ids, timings, and counts, not messages, tool input, or results, which hold the owner's data and would make every event large. `model.start` lists tools by name only.
- **In memory.** 5,000 events, gone at a restart; no table.
- **Sources are kept per browser,** in local storage.
- **Polling, each second,** since a plugin route's stream may not pass web pairing's bridge.

## What the build changed

- **Built as planned.** One change from the first pass: rows of the speed table are by source, bot, and model, not by source alone, so each bot's own tokens a second shows, as the owner asked.
- **Checked** with a throwaway fxbot on a mock model that answers as Cerebras does, its usage and `time_info` at 2,000 tokens a second, the console, and a check-only plugin: 21 checks passed. Each of 4 bot model calls had `speed.server` 2,000, the model, its ms and first output; a slowly streamed one had a wall speed of 145 tokens a second; tool and turn events had their ms; the plugin's `fx.providers.fetch` was a `model.request` from `plugin.probe` with the server's 2,000, and its `fx.models.ask` a `model.end` for the bot with the same; `fx.emit` and `fx.log` were events; a bad type was refused; `?after=` answered only what's newer; and the screen showed events and speeds in headless Chromium, light and dark, with one source picked showing only its events. That's the wiring: no real provider ran.
- **On the owner's demo fxbot,** with Cerebras and `inkling-2-small` for Guard and three bots, the console loaded and listened. A real turn's numbers are for the owner's first chat there.
- **The first real call lost Cerebras's `time_info`.** On the demo, a bot's turn on `inkling-2-small` gave its wall speed (1,119 tokens a second, 150 out, 541 ms to the first) but no server speed. The reader kept what a reply said of itself only when its body closed, and over a real connection libfx ends the model call at the stream's last event, before that. The mock closed its body with `[DONE]`, so the console's first checks passed. Now a streamed reply's usage and `time_info` are kept as their chunk passes, before libfx reads it. The mock got `late:<ms>`, which holds the body open after `[DONE]`: on the old code a 400 ms close lost `time_info`, and on the new it carries it, with the server's 2,000 tokens a second. Cerebras's own SDK types put `time_info` on streamed chunks.
- **On the owner's demo after the fix, with `inkling-2-small` on Cerebras:**

  | Source | Tokens out (reasoning) | Server tok/s | Wall tok/s | Time | First output |
  | --- | --- | --- | --- | --- | --- |
  | A bot's turn (`model`) | 753 (387) | 893.7 | 904 | 1,294 ms | 461 ms |
  | Guard's requests, 4 (`plugin.guard`) | 103 to 1,365 (43 to 1,242) | 1,115 to 1,201 | 315 to 1,013 | 320 to 1,347 ms | (whole replies) |
  | Permissions' summary (`plugin.permissions`) | 104 (64) | 1,200.2 | 1,386.7 | 214 ms | 139 ms |

  The bot's turn read 52,652 tokens, 51,200 of them from the cache. Guard's requests took whole replies, so their wall speed counts the wait for the first token too. One check that asked the owner took 1,921 ms in all: its first look took 569 ms, and its second look 1,347 ms, with 1,242 reasoning tokens.
- **The owner's first look at it on the demo, the same day:** "lots of errors. Also Its not clear token/s... Events are raw events... not well formatted. Also the stream of events is not well animated to show the sheer speed of stuff." The errors were Cerebras's rate limit. In five minutes, 110 calls were refused: 14 of Guard's requests (HTTP 429), 33 reviews by Permissions' reviewer, and 12 of the bots' own model calls (`rate_limited`), all on `inkling-2-small` and one key. The minute before each refusal held about 52 calls, 320,000 tokens in (48,000 uncached), and 10,000 out, under the 500,000 tokens a minute M0 read in the key's headers, with bursts of up to 22 requests in one second. So it's the burst, or Cerebras counts each request's `max_completion_tokens` too; the headers the console now keeps will say which. What changed:
  - **The SDK keeps why:** a reply's `x-ratelimit-*` headers as `limits`, and a refusal's message as `message`, on `model.end` and `model.request`, and a bot's `model.end` names its `provider`.
  - **Guard waits out a 429:** again after a quarter of a second, then twice as long each time, or as its `Retry-After` says, while the check's time allows, where before it tried once more after half a second and then asked the owner.
  - **The console was redone:** a card for each model, by who called it, with the last call's tokens a second in large numbers, who timed it, its last 40 calls as bars, and those refused; a strip of events a second for the last minute; a meter for the provider's rate limits; each event in words, with a speed bar that fills over the time the model took; levels as in a browser's console, with Verbose off at first; and new events playing in at their own pace, a burst as a cascade, each glowing in its source's color. Docked, it's compact. The colors are the dataviz palette's first three, checked for color blindness in light and dark.
  - **Checked with the mock and a stand-in for Guard's bursts,** in headless Chromium: 24 checks passed, among them a 429's message on a bot's call and a plugin's request, the limits from the headers, every event in words with no `undefined`, the levels, and a burst of 14 events landing over 520 ms. The dock's 12 checks passed again. The mock now sends Cerebras's headers and its 429 body.
  - **What the headers said,** from the demo's next real calls: it's `max_completion_tokens`, not the burst. Cerebras takes each request's prompt, at about 0.8 of its real tokens, and its whole output cap from the tokens a minute as it starts, and gives back none of what goes unused. Guard's checks at a cap of 4,096 were charged 5,858 for 2,228 tokens in, whether they wrote 344 or 709. A bot's call on `inkling-2-small`, which models.dev doesn't list, so fxbot gives libfx no output limit for it, was charged 16,529 for 178 tokens in and 198 out: about 16,400 held for its answer. Whether that's a cap libfx's engine sends or Cerebras's default for none couldn't be told from the installed package. Guard's first look now asks for 2,048 (its build notes). A bot's own cap stays as it is.
- **The top folds, at the owner's word on 2026-12-14:** "this top section should be collapsable or expandable. In large event streams it is harder to debug." Docked, the cards, strip, and limits took most of the panel, so few events showed. **Hide** above them folds the top to one line: each model's last speed, events a second, calls refused this minute, and the tightest limit. Choosing the line opens it again, and the choice is kept in the browser (`fxbot.console.top`). The limits are now listed tightest first: docked, the panel showed requests today and this hour, nearly all left, while the tokens this minute, the limit being hit, sat out of view. Checked with the mock and the Guard stand-in, in headless Chromium: 19 checks passed, among them the line's speeds, refusals, and tightest limit, the list growing from 464 to 743 px tall, and docked from 395 to 664 px, the choice kept after a reload and docked, Enter on the toggle, and the limits tightest first with the day's requests made tighter than the tokens.
- **"Make sure this isn't calculating against rate limits and dragging its average down,"** the owner asked the same day, of Guard's card: 930 large, a median of 1,161 on the server, 269 as received, 4 refused. A refused call has no speed, so it was never in the large number or the medians: 930 was the last answered check's own speed. But 269 wasn't a received speed. Guard asks for whole replies, so fxbot sees no first token, and the wall speed was the output over the whole round trip, the queue and the prompt's reading with it. Now only a streamed reply has a wall speed, and a whole one's is null, so Guard's card shows the server's speed alone. Checked with the mock and the Guard stand-in: with 8 of a burst of 10 refused, the card's large number and median stayed at the server's 2,000 (counting refusals as nothing would have made the median 0), the 2 answered requests had a wall speed of null, and a bot's streamed reply kept its own, 193; 11 checks passed.
- **Docked at the right of every screen,** at the owner's word the same day: "console needs to show to the right of everything, so I can see events while interacting." The app's beside panel shows only next to a bot's chat, and a link replaces what's in it, so the page API got the smallest place for it: `app.nav({ dock: true })`, whose button opens and closes the plugin's screen in a panel at the right of every screen (packages/ui/src/dock.tsx), kept open across screens and reloads, resizable, with **Open full screen** and **Close**, and a sheet on a phone. Docked, the console's events and speeds take two lines each. Checked in headless Chromium with the mock: 12 checks passed, beside a chat as a reply streamed, on Settings, after a reload, full screen, closed, and on a phone. The sheet needed `w-full!`: the sheet's own `data-[side=right]:w-3/4` outranks `w-full`, which also leaves the beside panel at three quarters of a phone's width, not the whole screen its comment says.
- **Size:** about 320 lines in core, events.ts and its wiring, and 390 in the plugin.
- **Fixed before 0.16.0, from the release's review (2026-12-15).** The first three were checked on a disposable fxbot with two stand-in plugins, and each check failed on the commit before:
  - **A provider's key in an event.** `fx.providers.fetch` masked the key only after the event stream had read the refusal, so a server that quotes a bad key put it in the stream. It's masked before now.
  - **An event hook that keeps failing.** Its failure was a log line, which is an event, which the same hook heard and failed on again, forever: on the commit before, a hook that always rejects kept fxbot at 96% CPU minutes after the check ended. Now the failure is logged without an event: one event, one line.
  - **`fx.emit`'s size** is checked whether or not a plugin listens, so a plugin's emit doesn't start to throw when the console is added.
  - **The page's queue,** which kept every event while the tab was hidden, keeps the list's 5,000, and the list's bottom clears the iPhone's home indicator. Its `page.js`, and permissions', are built from their own folders, so neither names a scratch folder. These were checked by reading, and the console still docks and shows a turn's events, wide and on a phone.
