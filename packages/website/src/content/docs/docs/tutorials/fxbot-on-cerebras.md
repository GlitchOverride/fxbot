---
title: "fxbot on Cerebras"
description: "In this tutorial you run your bots on Cerebras's inkling-2-small, have Guard check their work on it too, and watch how fast it goes in the console."
---

In this tutorial you run your bots on [Cerebras](https://www.cerebras.ai)'s `inkling-2-small`, have [Guard](/docs/how-to/guard-your-bots/) check their work on the same model, and watch how fast it goes in the [console](/docs/how-to/watch-events-in-the-console/). Cerebras serves it at about 1,000 to 3,000 tokens a second, so a bot's replies land almost as you send, and most of Guard's checks take under half a second.

<video class="shot" controls playsinline preload="metadata" poster="/video/fxbot-cerebras.jpg" width="1920" height="1080" aria-label="fxbot on Cerebras: a bot shopping on its own computer, Guard catching text a page aimed at the bot, and the console's speeds"><source src="/video/fxbot-cerebras.mp4" type="video/mp4" /></video>

You need:

- fxbot 0.16.0 or newer. If you don't have it yet, follow [Your first fxbot](/docs/tutorials/first-fxbot/) until it shows **Connect a model**, then come back here.
- a Cerebras account on Pay as You Go ([its pricing](https://www.cerebras.ai/pricing)). The free trial allows 5 requests a minute, too few for Guard, which checks each step a bot takes.

## Make a key

1. Open [cloud.cerebras.ai/platform](https://cloud.cerebras.ai/platform), and sign in.
2. Open **API Keys**, in the menu on the left, and choose **Generate API Key**.
3. Copy the key.

## Connect Cerebras

In setup's **Connect a model**, tap **Cerebras**, under **Use a key**. On an fxbot that's already set up, open **Settings** › **Providers**, choose **Add provider**, then **Cerebras**.

1. Paste the key, and tap **Add**. fxbot checks it with Cerebras first.
2. Pick `inkling-2-small` as the model. fxbot fills in `gpt-oss-120b`, so change it.
3. In setup, tap **Continue**: the model you pick there is the one your bots use. In **Settings**, tick **Make it the default for new bots**, so each new bot starts on it.

## Make a bot

In setup, the last step makes one: name it, pick how it looks, and tap **Create**. It starts on `inkling-2-small`.

To move a bot you already have, open its edit screen, with **Edit** in the panel beside its chat. Under **Model**, pick Cerebras and `inkling-2-small`, and choose **Save**.

## Add Guard and the console

Setup's **Essentials** give each bot a computer of its own, where it runs commands and a browser, and add **permissions**, which asks you before a risky step. Add two more from **Plugins**, on **Browse**:

- **guard:** a fast model checks what others say to your bots, each risky tool call, and what tools bring back, for text that tries to give a bot instructions.
- **console:** every event as it happens, in words, with each model's tokens a second.

## Put Guard and the reviewer on Cerebras

1. Open **Settings** › **Guard**. Under **Model**, pick Cerebras and `inkling-2-small`. Leave **Thinking, first look** at **Low** and **Thinking, a flag's second look** at **Medium**, and all three checks on.
2. Open **Settings** › **Permissions**. Pick Cerebras and `inkling-2-small` for the reviewer, and set its **Thinking** to **Low**. The reviewer looks at each risky step of a bot on **Auto**, the mode every bot starts on.

## Give it a job

Press **Console**, among the icons at the bottom of the sidebar. It docks at the right, beside the chat, and on a phone it opens over the screen.

Ask your bot for something that takes a few steps on its computer, such as:

```text wrap
Find three gift ideas under $50 for someone who loves mystery novels. Check real prices in the browser, and write me a page with what you found.
```

Watch the console as it works:

- **Chats** is your bot's speed, **Guard** its checks, and **Permissions** the reviewer's, each in tokens a second as Cerebras's servers timed them.
- Each event says what happened: a model answered, a tool finished, a step was allowed.

When a page the bot reads has text aimed at the bot, trying to make it do something, Guard shows a card above the message box with the words it found. **Let it read** gives the bot the page, with Guard's warning. **Withhold** keeps it from the bot, and the turn goes on.

## The settings at a glance

| Where | What | Pick |
| --- | --- | --- |
| **Plugins** | What's added | **computer** and **permissions**, from Essentials, then **guard** and **console** |
| **Settings** › **Providers** | Cerebras's model | `inkling-2-small`, the default for new bots |
| A bot's **Edit** | **Model** | Cerebras, `inkling-2-small` |
| **Settings** › **Guard** | **Model** | Cerebras, `inkling-2-small` |
| **Settings** › **Guard** | **Thinking, first look**, and **a flag's second look** | **Low**, and **Medium** |
| **Settings** › **Guard** | Checks | **Messages from others**, **Tool calls**, and **Tool results**, all on |
| **Settings** › **Permissions** | The reviewer, and its **Thinking** | Cerebras, `inkling-2-small`, **Low** |
| Beside a bot's message box | Its mode | **Auto** |

## Cerebras's rate limits

Cerebras limits each key's requests and tokens a minute. It counts each request's prompt and its whole output cap against the tokens when the request starts, not only what the model writes. So a busy turn, with a bot, Guard, and the reviewer on one key, reaches the limit sooner than its tokens add up to. That's why Guard's first look and the reviewer stay at **Low**: a lower level asks for a smaller cap.

The console's top shows what's left of the key's tokens this minute. When they run out, fxbot tries again by itself, and Guard tries again while its check's time allows, then asks you. If Guard's cards often say it couldn't check, run fewer turns at once, with **Turns at once** in **Settings** › **General**.

## What you have now

Bots on `inkling-2-small`, with Guard and the reviewer checking their steps on the same model, and the console showing how fast it all goes. From here:

- [Guard your bots](/docs/how-to/guard-your-bots/): its policy, what it did under **Recent**, and its other settings.
- [Talk with your bots on Discord](/docs/how-to/talk-with-your-bots-on-discord/), where Guard reads what others in your server say to them first.
- [Watch events in the console](/docs/how-to/watch-events-in-the-console/): filters, levels, and each event in full.
- [Cerebras](/docs/providers/cerebras/): its keys, its models, and what to do when a call fails.
