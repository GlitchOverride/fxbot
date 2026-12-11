---
title: "Watch events in the console"
description: "Turn on developer mode: every event in fxbot as it happens, by source, with each model's tokens a second as its server timed them."
---

The console is fxbot's developer mode: a screen, like a browser's dev tools, that shows every event as it happens. You see each turn, model call, and tool call of your bots, what plugins such as Guard and Permissions do, and how fast each model answers.

1. Add **console** from **Plugins**, on **Browse**. It needs fxbot 0.16.0 or newer.
2. Press **Console**, among the icons at the bottom of the sidebar. It opens docked at the right of every screen, and stays there as you chat and move around. Press it again, or **Close**, to close it.
3. Talk with a bot. Its events show beside the chat as they happen, newest at the bottom.

Drag the console's left edge to make it wider. **Open full screen** gives it the whole page, at `/console`. On a phone, it opens over the screen.

While the console isn't added, fxbot makes no events at all. Remove it, or switch it off in **Plugins**, to turn developer mode off.

## Pick what shows

- **Sources** picks where events come from. Each one fxbot has seen is listed, all on at first. **only** beside one shows just that one, and **All** and **None** pick every one or none. Your choice is kept in this browser.
- **Filter** shows only events whose source, type, bot, or details have the words you type.
- **Pause** stops new events from showing, and **Resume** brings in what came meanwhile. **Clear** empties the list.
- **Click an event** to see all of it, as JSON.

The sources:

| Source | What it is |
| --- | --- |
| `turn` | A bot's turn: its start, and its end, with how it ended and how long it took |
| `step` | Each step of a turn: a model call and the tools it asked for |
| `model` | Each model call of a bot's chats: its model and why it ran (`agent`, `compaction`, `title`), when its first output came, and its end, with tokens in and out and its speed |
| `tool` | Each tool call: its name, and its end, with whether it worked and how long it took |
| `permission` | Each tool call's permission check |
| `mcp`, `wait`, `delegation` | Calls to MCP servers, a turn waiting on you, and work handed to a subagent |
| `journal` | Where libfx keeps a chat: each write and restore |
| `plugin.<name>` | A plugin's: each line of its log, what it reports, such as Guard's `check` and Permissions' `card`, and its own model requests |

## Read the speeds

Above the events, a table counts the model calls and checks of the sources shown, by bot and model:

- **tok/s server** is output tokens a second as the provider's server timed them, from the `time_info` its answer carries: the completion tokens over `completion_time`. [Cerebras](/docs/providers/cerebras/) sends it. Other providers don't, and show –.
- **tok/s wall** is output tokens a second as they reached fxbot, from the first to the last. It includes the network, so it's lower than the server's.
- **First output** is how long the model took to start answering.
- **Time** is the whole call, the median (p50) and the slowest one in twenty (p95).
- **Last minute** is the calls, or Guard's checks, in the last 60 seconds, and their tokens out.

A Guard check on Cerebras shows as `plugin.guard` `model.request`, with the server's speed, and its verdict as `plugin.guard` `check`.

## What it keeps

The console keeps the newest 5,000 events in memory, and none on disk: a restart of fxbot or the plugin starts the list over. It doesn't show what was said: events carry ids, names, timings, and token counts, and a tool call's name without its input or result.
