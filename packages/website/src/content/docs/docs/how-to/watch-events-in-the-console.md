---
title: "Watch events in the console"
description: "Turn on developer mode: every event in fxbot as it happens, in words, with each model's tokens a second, how busy fxbot is, and the provider's rate limits."
---

The console is fxbot's developer mode: a screen, like a browser's dev tools, that shows every event as it happens. You see each turn, model call, and tool call of your bots, what plugins such as Guard and Permissions do, and how fast each model answers.

1. Add **console** from **Plugins**, on **Browse**. It needs fxbot 0.16.0 or newer.
2. Press **Console**, among the icons at the bottom of the sidebar. It opens docked at the right of every screen, and stays there as you chat and move around. Press it again, or **Close**, to close it.
3. Talk with a bot. Its events show beside the chat as they happen, newest at the bottom.

Drag the console's left edge to make it wider. **Open full screen** gives it the whole page, at `/console`. On a phone, it opens over the screen.

While the console isn't added, fxbot makes no events at all. Remove it, or switch it off in **Plugins**, to turn developer mode off.

## Read the top

- **A card for each model,** by who called it: **Chats**, for your bots' turns, and each plugin's own, such as **Guard**'s checks and the reviews of **Permissions**' reviewer. Its large number is the last call's speed, in tokens a second, and the line under it says who timed it:
  - **On the provider's server** is output tokens a second as the server timed them, from the `time_info` its answer carries: the completion tokens over `completion_time`. [Cerebras](/docs/providers/cerebras/) sends it.
  - **As received** is output tokens a second as they reached fxbot, from the first to the last. It includes the network, so it's lower. Providers that don't send `time_info` show only this. Only a streamed answer has it: Guard asks for whole answers, so its card shows the server's speed alone.

  Its bars are the last 40 calls, a red mark for each one refused. Under them are the median speeds, the calls in the last minute, and how many were refused. A refused call has no speed, so it never counts in the large number or the medians. Hold the pointer on a bar for its call.
- **Events a second,** over the last 10 seconds, with the models' tokens a second, and a bar for each second of the last minute, in red for what failed or was refused.
- **The provider's rate limits,** when its answers say them, as Cerebras's do: what's left of its tokens this minute and its requests today, the tightest first. When what's left runs low, the next requests are refused, with a 429.

To give the events more room, choose **Hide** above the cards. The top folds to one line: each model's last speed, events a second, calls refused this minute, and the tightest limit. Choose the line to open it again. The console remembers which you left it in.

## Read the events

Each event says in words what happened, with its source, its bot, and its time: "inkling-2-small answered", with its tokens and how long it took, "web_search finished in 655 ms", or "Cerebras refused it: rate limit", with the provider's own message. A model call shows its speed on the right, with a bar that fills over the time the model took to make its tokens.

New events play in as they happened, about a second late. A burst, such as Guard's checks of a long result, comes in as a cascade, each event glowing in its source's color. Failures are red, and what waits on you, such as a check that asked you, is amber.

## Pick what shows

- **The first button** picks levels, as in a browser's console, and is named by those it shows: **Errors, Warnings, Info** at first. **Errors** are what failed or was refused, **Warnings** what waits on you or was cut short, and **Info** what happened. **Verbose** adds the steps between: each step, a model call's start and its first tokens, a tool's start, and each save of a chat. Verbose is off at first. The counts of errors and warnings beside the filter show only those.
- **The next one,** **All sources** at first, picks where events come from. Each one fxbot has seen is listed, all on. **only** beside one shows just that one, and **All** and **None** pick every one or none.
- **Filter** shows only events whose words, source, bot, or details have what you type.
- **Pause** stops new events from showing, and **Resume** brings in what came meanwhile. **Clear** empties the list.
- **Click an event** to see all of it, as JSON.

Your levels and sources are kept in this browser.

The sources:

| Source | What it is |
| --- | --- |
| `turn` | A bot's turn: its start, and its end, with how it ended and how long it took |
| `step` | Each step of a turn: a model call and the tools it asked for |
| `model` | Each model call of a bot's chats: its model and why it ran (`agent`, `compaction`, `title`), when its first output came, and its end, with tokens in and out, its speed, and the provider's rate limits, or why it failed |
| `tool` | Each tool call: its name, and its end, with whether it worked and how long it took |
| `permission` | Each tool call's permission check |
| `mcp`, `wait`, `delegation` | Calls to MCP servers, a turn waiting on you, and work handed to a subagent |
| `journal` | Where libfx keeps a chat: each write and restore |
| `plugin.<name>` | A plugin's: each line of its log, what it reports, such as Guard's `check` and Permissions' `card`, and its own model requests |

## When calls are refused

A provider refuses calls past its rate limit with a 429, and the console shows each one in red, with the provider's message, such as Cerebras's "Tokens per minute limit exceeded". Cerebras counts a call's whole output cap, and its prompt, as soon as the call starts, however few tokens it writes, so the limits meter drops faster than the tokens the calls show. Every bot and plugin on one key shares its limit, so a burst of Guard's checks can slow a bot's turn, and the other way around:

- **A bot's model call** is tried again by fxbot, and its turn goes on.
- **Guard** tries again after a quarter of a second, then twice as long each time, while its check's time allows. Past that, the check asks you, as one it couldn't make.
- **Permissions' reviewer,** which decides whether a call needs you, asks you on a card when its own model call fails.

If refusals keep coming, give Guard a model of its own, or another provider's, in **Settings** › **Guard**, or raise the key's limits with the provider.

## What it keeps

The console keeps the newest 5,000 events in memory, and none on disk: a restart of fxbot or the plugin starts the list over. It doesn't show what was said: libfx's events carry ids, names, timings, and token counts, and a tool call's name without its input or result. An error shows its message, and a plugin's log lines and events show what the plugin put in them, such as why Guard held something.
