// The console: fxbot's event stream, kept here and shown on the plugin's screen (docs/_completed/phases/developer-console.md).
// Adding the plugin is developer mode: fxbot makes events only while a plugin listens, and this one is that plugin.
import type { FxbotEvent, PluginApi } from "@fxbot/sdk";
import { randomUUID } from "node:crypto";

// The newest events, in memory: they go when fxbot or the plugin restarts.
const most = 5000;

export default function setup(fx: PluginApi) {
  // Which run of the plugin the ids are from: a restart starts them over, and the page starts over with them.
  const run = randomUUID();
  const kept: FxbotEvent[] = [];
  fx.on("event", (event) => {
    kept.push(event);
    if (kept.length > most) kept.splice(0, kept.length - most);
  });

  // The events after `after`, oldest first, up to 1,000 at a time.
  fx.route("GET", "/events", (request) => {
    const after = Number(new URL(request.url).searchParams.get("after")) || 0;
    let low = 0;
    let high = kept.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (kept[mid].id <= after) low = mid + 1;
      else high = mid;
    }
    const events = kept.slice(low, low + 1000);
    // `now`, the server's clock, which the page's last minute runs by, since a phone's can be off.
    return Response.json({ run, events, last: events.at(-1)?.id ?? after, kept: kept.length, now: Date.now() });
  });
}
