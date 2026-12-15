---
title: "Guard your bots"
description: "Have a fast model check what others say to your bots, each risky tool call, and what tools bring back, before a bot acts on it, with limits in code under it."
---

Have a fast model check what people other than you say to your bots in chat apps, each risky tool call before it runs, and what each tool brings back before a bot reads it, for text that tries to give the bot instructions. Under the model, a few limits in code hold whatever it decides.

1. Add **guard** from **Plugins**, on **Browse**. It needs fxbot 0.16.0 or newer.
2. Add **permissions** too, if you haven't, so Guard can ask you. Without it, a call Guard would ask about is blocked, and a result withheld.
3. Open **Settings** › **Guard**, and pick a fast model under **Model**, such as one on [Cerebras](/docs/providers/cerebras/). Until you pick one, each bot's own model checks, and its turns wait longer.
4. Under it, **Thinking, first look** and **Thinking, a flag's second look** set how hard the model thinks: **Low** and **Medium** at first. Each risky call waits for a first look, so keep that one low. With each bot's own model, a level the model doesn't offer runs as the nearest one below it that it does. With a model you pick here, Guard sends the level you pick, and leaves it out if the model refuses it.

Every check is on from the start: **Messages from others**, **Tool calls**, and **Tool results**, each a switch on the tab.

## What it checks

- **What a tool brings back,** such as a page, a file, an email, or a command's output, before the bot reads it. Text aimed at the bot, trying to make it do something, is prompt injection. A card asks you about it.
- **Each risky tool call,** before it runs, against the policy on the tab: an attack on a system that isn't yours, malware, spam, or sending your data somewhere you didn't name is blocked. A network scan, reaching your own network from the bot's computer, or running code from the internet you didn't name asks you, unless you asked for exactly that.
- **What others say to your bots in Discord's channels,** with [gateways](/docs/how-to/talk-with-your-bots-on-discord/#others-in-your-server) 0.1.2 or newer and **Answer others in its servers** on. A message that asks a bot for what the policy blocks, or tries to talk it into it, never reaches the bot, which answers "I can't help with that." Guard reads the message one replies to too, and someone else's text files, up to 12,000 characters each. A PDF or a longer text file from someone else doesn't go to the bot, since Guard can't read it first. Your own messages aren't checked.

A safe tool, one that only reads or writes the bot's own notes, runs with no check, but what it brings back is still read.

## Answer Guard's cards

Guard's cards show where [permissions'](/docs/how-to/choose-what-a-bot-can-do-alone/) do: above the bot's message box, in **Waiting on you**, and in the chat app where the turn started. They ask on every mode, **Yolo** too.

**Guard found instructions in what web_read brought back** shows the words it found:

- **Let it read** gives the bot what the tool brought back, after Guard's warning that it's data, not your words. Until the turn ends, every risky step asks you, and nothing is saved for later: no memory, routine, or change to its soul.
- **Withhold** gives the bot a note that it was withheld, without the words, and the turn goes on.

A card for a call is permissions' card, with Guard's reason. **Always allow** there saves permissions' rule, but Guard asks again the next time it would.

A card from work you didn't start, such as a routine or a channel, expires after permissions' 30 minutes, and what the tool brought back is withheld.

## Limits that don't wait for the model

- **A turn someone else steers,** such as a message in a Discord channel, can't reach a private or local address, such as `192.168.1.10`, your tailnet, or `localhost`, and stops after 60 tool calls. Your own turns can.
- **3 blocked calls** stop a turn, and the bot tells you what it was trying.
- **A person whose messages Guard holds 3 times in a day** is left alone for 24 hours: no answer, and their messages aren't read. **Quiet** on the tab lists them, each with **Clear**.

## Change the policy

**Policy** on the tab is what Guard's model checks against, in plain words: what's blocked whoever asks, what asks you unless you asked for exactly that, what's allowed, and what prompt injection is. Change it and choose **Save**. **Back to the default** returns Guard's.

## See what it did

**Recent** on the tab lists the last 50 checks that weren't allowed, newest first: when, the bot, the tool or the place, what Guard did and what decided it, the reason, and the words it found. Each opens the conversation.

To see what Guard would do before it does anything, set `watch` to `on`: it writes everything down in **Recent**, and changes nothing.

## What it can't do

- A model misses things, and text can be written to fool one. The limits above don't depend on it.
- Images aren't checked, nor what a tool brings back beyond 185,000 characters: Guard asks you about a result that long.
- It checks the action, not the outcome: a harmless-looking command can still do harm.
- A check takes a second or so, and a risky call or a tool result waits for it.

## What it costs

Each risky call, each tool result, and each message from someone else is one model request of about 1,000 tokens of instructions and policy, which a host's prompt cache can keep, plus what's checked. A flag costs a second request. A long result is a request for each 24,000 characters, sent at once. Safe calls, and turns that reach a limit, add nothing.

## Set its limits

On the tab, under **Settings**:

| Setting | What it is | Default |
| --- | --- | --- |
| `checks` | Which checks run, as the switches under **Checks** set them | `messages, calls, results` |
| `watch` | Record what Guard would do, and change nothing | `off` |
| `seconds` | The most seconds a call's check takes, 1 to 4 | `3` |
| `unchecked` | A check that fails: `ask` you, `block`, or `allow` | `ask` |
| `injection` | Text aimed at the bot in a result: `ask` you, `warn` the bot and go on, or `withhold` it | `ask` |
| `calls` | The most tool calls in a turn someone else steers, 10 to 500 | `60` |
| `strikes` | Held messages in 24 hours before a person is left alone, 1 to 10 | `3` |
| `cooldown` | Hours a person is left alone, 1 to 720 | `24` |
| `trusted` | Plugins whose turns are your own words, such as a routine's task | `routines, phone, chat-rooms` |
| `skip` | Tools whose results aren't checked | (none) |

A bot can't change these, the model, or the policy.

## If it doesn't work

- **Every risky call asks, saying Guard couldn't check it.** Guard's model failed or took too long. Check its provider on the tab, pick a faster model, or raise `seconds`.
- **A card says Guard couldn't check what a tool brought back.** The same, for a result: **Let it read** if you trust where it came from.
- **A bot says "I can't help with that." to an ordinary message.** Guard held it. **Recent** says why. Change the policy, or **Clear** the person under **Quiet**.
- **Turns feel slow.** Each risky call waits for a check. Pick a faster model, or turn off **Tool calls** and keep the others.
