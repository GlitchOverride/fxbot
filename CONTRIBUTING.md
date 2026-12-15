# Contributing to fxbot

Thanks for helping. fxbot is a small core plus plugins, and most of what it can do lives in plugins: [Core and plugins](https://fxbot.sh/docs/explanation/core-and-plugins/) says which is which.

- **A fix** is welcome as a pull request against the open `release/<next version>` branch, not `main`. Say what was wrong and how you checked it: there are no automated tests, so each change is checked by hand.
- **A change to core** starts with an issue. The owner plans each one first, in a phase doc ([docs/research-directive.md](docs/research-directive.md)), and most new features turn out to be plugins.
- **A plugin** lives in your own repository, not this one. Anyone can add it from GitHub, and you ship its updates yourself: see [Write a plugin](https://fxbot.sh/sdk/how-to/write-a-plugin/).
- **A listing** puts your plugin, skill, or MCP server on every fxbot's **Browse**, labeled **Listed**. It's a pull request against `main` that adds one entry to one of the lists, and a check on it says what to fix: see [Publish a plugin](https://fxbot.sh/sdk/how-to/publish-a-plugin/).
- **A listing that does harm**, or pretends to be someone else's: [report it](https://github.com/iammrduncan/fxbot/issues/new?template=report-a-listing.yml).

Coding agents read [AGENTS.md](AGENTS.md) and [CONVENTIONS.md](CONVENTIONS.md) first, and so can you.
