// The console's screen: fxbot's events as they happen, like a browser's dev tools, with a choice of sources, a filter,
// and each source's model speed: tokens a second as the provider's server timed them (Cerebras's `time_info`) and as
// fxbot saw them arrive. Built into page.js; see the README.
import { useEffect, useMemo, useRef, useState } from "react";
import { api, ui, useBots } from "@fxbot/app";

// The page keeps up to this many, as the plugin does.
const most = 5000;
const shownMost = 1000;
const saved = "fxbot.console.hidden";

async function call(path) {
  const res = await api(path);
  const answer = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(answer.error ?? `HTTP ${res.status}`);
  return answer;
}

// Sources in a steady order: libfx's as a chat runs, then the plugins'.
const order = ["turn", "step", "model", "tool", "permission", "wait", "mcp", "delegation", "journal"];
const rank = (source) => (order.includes(source) ? order.indexOf(source) : order.length);
const bySource = (a, b) => rank(a) - rank(b) || a.localeCompare(b);

const time = (at) => {
  const d = new Date(at);
  const two = (n) => String(n).padStart(2, "0");
  return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}.${String(d.getMilliseconds()).padStart(3, "0")}`;
};
const ms = (n) => (typeof n === "number" ? (n >= 10000 ? `${(n / 1000).toFixed(1)} s` : `${Math.round(n)} ms`) : "");
const num = (n) => (typeof n === "number" ? n.toLocaleString() : "–");
const clip = (text, n = 160) => (text.length > n ? `${text.slice(0, n - 1)}…` : text);
const output = (usage) => usage?.outputTokens ?? usage?.completion_tokens ?? usage?.output_tokens;
const isModel = (e) => e.type === "model.end" || e.type === "model.request";

// A line for an event, by its type.
function summary(e) {
  const d = e.data ?? {};
  const speed = d.speed?.server != null ? `${num(d.speed.server)} tok/s server` : d.speed?.wall != null ? `${num(d.speed.wall)} tok/s wall` : "";
  const parts = (...list) => list.filter(Boolean).join(" · ");
  switch (e.type) {
    case "log":
      return d.line;
    case "turn.start":
      return parts(d.resumed && "resumed");
    case "turn.end":
      return parts(d.outcome, d.error, ms(d.ms));
    case "model.start":
      return parts(d.model, d.purpose, `${d.messageCount} messages`, d.tools?.length ? `${d.tools.length} tools` : "");
    case "model.end":
      return parts(d.error ?? d.finishReason, d.usage && `${num(d.usage.inputTokens)} in, ${num(d.usage.outputTokens)} out`, speed, d.firstMs != null && `first ${ms(d.firstMs)}`, ms(d.ms));
    case "model.request":
      return parts(d.provider, d.model, d.error ?? d.status, d.usage && `${num(output(d.usage))} out`, speed, ms(d.ms));
    case "request":
      return parts(d.provider, d.path, d.error ?? d.status, ms(d.ms));
    case "tool.start":
    case "permission.start":
      return d.call?.name;
    case "tool.end":
      return parts(d.call?.name, d.status, d.error, ms(d.ms));
    case "permission.end":
      return parts(d.call?.name, d.decision, d.error);
    case "check":
      return parts(`${d.kind} ${d.target}`, `${d.verdict} (${d.decided})`, d.watched && "watching", ms(d.ms), d.reason);
    case "card":
      return parts(`${d.kind} ${d.tool}`, d.state, d.reason);
    default:
      return clip(JSON.stringify(d));
  }
}

// Red for what failed or was stopped, amber for what waits on the owner or was cut short.
function tone(e) {
  const d = e.data ?? {};
  if (d.error || d.outcome === "failed" || (typeof d.status === "number" && d.status >= 400) || d.status === "failure") return "error";
  if (["block", "withheld", "held", "denied"].includes(d.verdict) || d.state === "denied") return "error";
  if (["asked", "dropped"].includes(d.verdict) || d.state === "open" || d.outcome === "cancelled" || d.cancelled || d.finishReason === "length") return "warn";
  return "";
}
const colors = {
  error: { background: "color-mix(in oklab, var(--destructive) 10%, transparent)", color: "var(--destructive)" },
  warn: { background: "color-mix(in oklab, #f59e0b 12%, transparent)" },
};

const median = (list, p = 0.5) => {
  if (!list.length) return null;
  const sorted = [...list].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
};

// Model calls and checks by source, bot, and model: how many, how fast, and how much in the last minute.
function stats(events, nameOf) {
  const now = Date.now();
  const rows = new Map();
  for (const e of events) {
    const kind = isModel(e) ? "model calls" : e.type === "check" ? "checks" : null;
    if (!kind) continue;
    const what = [e.bot && kind === "model calls" ? nameOf(e.bot) : "", kind === "model calls" ? (e.data?.model ?? "") : ""].filter(Boolean).join(" · ");
    const key = `${e.source} ${kind} ${what}`;
    const row = rows.get(key) ?? rows.set(key, { key, source: e.source, kind, what, count: 0, server: [], wall: [], first: [], ms: [], minute: 0, tokens: 0, last: null }).get(key);
    const d = e.data ?? {};
    row.count++;
    if (typeof d.ms === "number") row.ms.push(d.ms);
    if (typeof d.firstMs === "number") row.first.push(d.firstMs);
    if (d.speed?.server != null) row.server.push(d.speed.server);
    if (d.speed?.wall != null) row.wall.push(d.speed.wall);
    if (d.speed?.server != null || d.speed?.wall != null) row.last = d.speed.server ?? d.speed.wall;
    if (now - e.at <= 60_000) {
      row.minute++;
      row.tokens += output(d.usage) ?? 0;
    }
  }
  return [...rows.values()].sort((a, b) => bySource(a.source, b.source) || a.kind.localeCompare(b.kind) || a.what.localeCompare(b.what));
}

function Stats({ rows, narrow }) {
  if (!rows.length) return null;
  const per = (row) => `${num(row.minute)} ${row.kind === "checks" ? (row.minute === 1 ? "check" : "checks") : row.minute === 1 ? "call" : "calls"}${row.tokens ? `, ${num(row.tokens)} tokens out` : ""} in the last minute`;
  // Narrow, as when docked: each row on two lines, with every number.
  if (narrow)
    return (
      <div style={{ border: "1px solid var(--border)", borderRadius: 8, fontSize: 12, fontVariantNumeric: "tabular-nums" }}>
        {rows.map((row, i) => (
          <div key={row.key} style={{ padding: "6px 10px", ...(i ? { borderTop: "1px solid var(--border)" } : {}) }}>
            <div>
              <span style={{ fontFamily: "var(--font-mono, monospace)" }}>{row.source}</span> <span style={{ color: "var(--muted-foreground)" }}>{row.kind}</span>
              {row.what && <span> · {row.what}</span>}
            </div>
            <div style={{ color: "var(--muted-foreground)" }}>
              {[
                row.server.length && (
                  <span key="s" style={{ color: "var(--foreground)" }} title="Output tokens a second, from the reply's time_info: the provider's server's own timing.">
                    {num(median(row.server))} tok/s server (last {num(row.server.at(-1))})
                  </span>
                ),
                row.wall.length && <span key="w">{num(median(row.wall))} tok/s wall</span>,
                row.first.length && <span key="f">first {ms(median(row.first))}</span>,
                row.ms.length && (
                  <span key="t">
                    {ms(median(row.ms))} p50, {ms(median(row.ms, 0.95))} p95
                  </span>
                ),
                <span key="c">{num(row.count)} in all</span>,
                <span key="m">{per(row)}</span>,
              ]
                .filter(Boolean)
                .flatMap((part, j) => (j ? [" · ", part] : [part]))}
            </div>
          </div>
        ))}
      </div>
    );
  const cell = { padding: "4px 10px", whiteSpace: "nowrap", textAlign: "right" };
  const head = { ...cell, fontWeight: 500, color: "var(--muted-foreground)" };
  return (
    <div style={{ overflowX: "auto", border: "1px solid var(--border)", borderRadius: 8 }}>
      <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 12, fontVariantNumeric: "tabular-nums" }}>
        <thead>
          <tr>
            <th style={{ ...head, textAlign: "left" }}>Source</th>
            <th style={head}>Count</th>
            <th style={head} title="Output tokens a second, from the reply's time_info: the provider's server's own timing. Cerebras sends it.">
              tok/s server (p50 · last)
            </th>
            <th style={head} title="Output tokens a second as fxbot saw them arrive, from the first output to the end.">
              tok/s wall (p50)
            </th>
            <th style={head}>First output (p50)</th>
            <th style={head}>Time (p50 · p95)</th>
            <th style={head}>Last minute</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} style={{ borderTop: "1px solid var(--border)" }}>
              <td style={{ ...cell, textAlign: "left" }}>
                <span style={{ fontFamily: "var(--font-mono, monospace)" }}>{row.source}</span> <span style={{ color: "var(--muted-foreground)" }}>{row.kind}</span>
                {row.what && <span> · {row.what}</span>}
              </td>
              <td style={cell}>{num(row.count)}</td>
              <td style={cell}>{row.server.length ? `${num(median(row.server))} · ${num(row.server.at(-1))}` : "–"}</td>
              <td style={cell}>{row.wall.length ? num(median(row.wall)) : "–"}</td>
              <td style={cell}>{row.first.length ? ms(median(row.first)) : "–"}</td>
              <td style={cell}>{row.ms.length ? `${ms(median(row.ms))} · ${ms(median(row.ms, 0.95))}` : "–"}</td>
              <td style={cell}>
                {num(row.minute)} {row.kind === "checks" ? (row.minute === 1 ? "check" : "checks") : row.minute === 1 ? "call" : "calls"}
                {row.tokens ? `, ${num(row.tokens)} tokens out` : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// The sources to show: every one seen, each on until the owner turns it off. Kept in this browser.
function Sources({ seen, hidden, setHidden }) {
  const { Button, Checkbox, Popover, PopoverTrigger, PopoverContent } = ui;
  const on = seen.filter((s) => !hidden.includes(s));
  const label = !seen.length ? "Sources" : on.length === seen.length ? "All sources" : on.length === 1 ? on[0] : `${on.length} of ${seen.length} sources`;
  const flip = (source) => setHidden(hidden.includes(source) ? hidden.filter((s) => s !== source) : [...hidden, source]);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="sm" variant="outline">
          {label} ▾
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" style={{ width: 260, padding: 8 }}>
        <div style={{ display: "flex", gap: 6, paddingBottom: 6, borderBottom: "1px solid var(--border)", marginBottom: 6 }}>
          <Button size="sm" variant="ghost" onClick={() => setHidden([])}>
            All
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setHidden(seen)}>
            None
          </Button>
        </div>
        {seen.length ? (
          <div style={{ display: "grid", gap: 2, maxHeight: 320, overflowY: "auto" }}>
            {seen.map((source) => (
              <label key={source} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 6px", borderRadius: 6, cursor: "pointer", fontSize: 13 }}>
                <Checkbox checked={!hidden.includes(source)} onCheckedChange={() => flip(source)} />
                <span style={{ fontFamily: "var(--font-mono, monospace)" }}>{source}</span>
                <button
                  type="button"
                  onClick={(event) => (event.preventDefault(), setHidden(seen.filter((s) => s !== source)))}
                  style={{ marginLeft: "auto", fontSize: 11, color: "var(--muted-foreground)", background: "none", border: 0, cursor: "pointer" }}
                >
                  only
                </button>
              </label>
            ))}
          </div>
        ) : (
          <p style={{ fontSize: 13, color: "var(--muted-foreground)", padding: 6 }}>No events yet.</p>
        )}
      </PopoverContent>
    </Popover>
  );
}

const column = { flexShrink: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };

// A row on one line, or narrow, as when docked, its time, type, source, and bot above what it says.
function Row({ event, bot, open, toggle, narrow }) {
  const line = summary(event) ?? "";
  if (narrow)
    return (
      <div style={{ borderBottom: "1px solid var(--border)", ...(colors[tone(event)] ?? {}) }}>
        <button
          type="button"
          onClick={toggle}
          style={{ display: "grid", gap: 1, width: "100%", textAlign: "left", padding: "4px 8px", background: "none", border: 0, cursor: "pointer", color: "inherit", font: "inherit" }}
        >
          <span style={{ display: "flex", gap: 8, minWidth: 0 }}>
            <span style={{ color: "var(--muted-foreground)", flexShrink: 0 }}>{time(event.at)}</span>
            <span style={{ flexShrink: 0 }}>{event.type}</span>
            <span style={{ ...column, flexShrink: 1, color: "var(--muted-foreground)" }}>
              {event.source}
              {bot ? ` · ${bot}` : ""}
            </span>
          </span>
          {line && <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: open ? "pre-wrap" : "nowrap", wordBreak: "break-word" }}>{line}</span>}
        </button>
        {open && (
          <pre style={{ margin: 0, padding: "4px 8px 10px 8px", whiteSpace: "pre-wrap", wordBreak: "break-word", fontSize: 11, color: "var(--muted-foreground)" }}>{JSON.stringify(event, null, 2)}</pre>
        )}
      </div>
    );
  return (
    <div style={{ borderBottom: "1px solid var(--border)", ...(colors[tone(event)] ?? {}) }}>
      <button
        type="button"
        onClick={toggle}
        style={{ display: "flex", gap: 10, width: "100%", textAlign: "left", padding: "3px 8px", background: "none", border: 0, cursor: "pointer", color: "inherit", font: "inherit", alignItems: "baseline" }}
      >
        <span style={{ color: "var(--muted-foreground)", flexShrink: 0 }}>{time(event.at)}</span>
        <span style={{ ...column, width: 128, color: "var(--muted-foreground)" }}>{event.source}</span>
        <span style={{ ...column, width: 144 }}>{event.type}</span>
        <span style={{ ...column, width: 88, color: "var(--muted-foreground)" }}>{bot ?? ""}</span>
        <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: open ? "pre-wrap" : "nowrap", wordBreak: "break-word" }}>{line}</span>
      </button>
      {open && (
        <pre style={{ margin: 0, padding: "6px 8px 10px 8px", whiteSpace: "pre-wrap", wordBreak: "break-word", fontSize: 11, color: "var(--muted-foreground)" }}>
          {JSON.stringify(event, null, 2)}
        </pre>
      )}
    </div>
  );
}

function ConsoleScreen() {
  const { Button, Header, Input } = ui;
  const bots = useBots() ?? [];
  const [events, setEvents] = useState([]);
  const [error, setError] = useState("");
  const [paused, setPaused] = useState(false);
  const [text, setText] = useState("");
  const [opened, setOpened] = useState(() => new Set());
  const [hidden, setHiddenState] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(saved) ?? "[]");
    } catch {
      return [];
    }
  });
  const setHidden = (next) => {
    setHiddenState(next);
    localStorage.setItem(saved, JSON.stringify(next));
  };
  const at = useRef({ run: null, last: 0, floor: 0 });
  const list = useRef(null);
  const stuck = useRef(true);
  // Narrow, as when docked beside the app: each event on two lines.
  const frame = useRef(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setNarrow(entry.contentRect.width < 720));
    watch.observe(frame.current);
    return () => watch.disconnect();
  }, []);

  // New events every second, while not paused. A new run of the plugin starts the list over.
  useEffect(() => {
    if (paused) return;
    let stop = false;
    let timer;
    const poll = async () => {
      try {
        const answer = await call(`events?after=${at.current.run ? at.current.last : 0}`);
        if (stop) return;
        const fresh = answer.run !== at.current.run;
        at.current.run = answer.run;
        at.current.last = answer.last;
        const add = answer.events.filter((e) => e.id > at.current.floor || fresh);
        if (fresh) at.current.floor = 0;
        setEvents((had) => (fresh ? add : [...had, ...add]).slice(-most));
        setError("");
        // Catching up: the next page at once.
        timer = setTimeout(poll, answer.events.length >= 1000 ? 0 : 1000);
      } catch (e) {
        if (stop) return;
        setError(e.message);
        timer = setTimeout(poll, 3000);
      }
    };
    poll();
    return () => ((stop = true), clearTimeout(timer));
  }, [paused]);

  const seen = useMemo(() => [...new Set(events.map((e) => e.source))].sort(bySource), [events]);
  const chosen = useMemo(() => events.filter((e) => !hidden.includes(e.source)), [events, hidden]);
  const needle = text.trim().toLowerCase();
  const shown = useMemo(
    () => (needle ? chosen.filter((e) => `${e.source} ${e.type} ${bots.find((b) => b.id === e.bot)?.name ?? ""} ${JSON.stringify(e.data)}`.toLowerCase().includes(needle)) : chosen).slice(-shownMost),
    [chosen, needle, bots],
  );
  const rows = useMemo(() => stats(chosen, (id) => bots.find((b) => b.id === id)?.name ?? "a bot"), [chosen, bots]);

  // Kept at the bottom as events come, unless the owner scrolled up.
  useEffect(() => {
    const el = list.current;
    if (el && stuck.current) el.scrollTop = el.scrollHeight;
  }, [shown]);
  const scrolled = () => {
    const el = list.current;
    stuck.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
  };
  const toggle = (id) => setOpened((had) => (had.has(id) ? (had.delete(id), new Set(had)) : new Set(had).add(id)));
  const clear = () => {
    at.current.floor = at.current.last;
    setEvents([]);
    setOpened(new Set());
  };

  return (
    <div ref={frame} style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
      <Header title="Console">
        <Button size="sm" variant="ghost" onClick={() => setPaused(!paused)}>
          {paused ? "Resume" : "Pause"}
        </Button>
        <Button size="sm" variant="ghost" onClick={clear}>
          Clear
        </Button>
      </Header>
      <div style={{ display: "flex", flexDirection: "column", gap: 10, flex: 1, minHeight: 0, padding: "0 12px 12px" }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <Sources seen={seen} hidden={hidden} setHidden={setHidden} />
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Filter" style={{ maxWidth: 280, height: 32 }} />
          <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>
            {num(shown.length)} of {num(events.length)} events{paused ? ", paused" : ""}
          </span>
          {error && <span style={{ fontSize: 12, color: "var(--destructive)" }}>{error}</span>}
        </div>
        <Stats rows={rows} narrow={narrow} />
        <div
          ref={list}
          role="log"
          aria-label="Events"
          onScroll={scrolled}
          style={{ flex: 1, minHeight: 0, overflowY: "auto", border: "1px solid var(--border)", borderRadius: 8, fontFamily: "var(--font-mono, ui-monospace, monospace)", fontSize: 12 }}
        >
          {shown.length ? (
            shown.map((event) => <Row key={event.id} event={event} bot={bots.find((b) => b.id === event.bot)?.name} open={opened.has(event.id)} toggle={() => toggle(event.id)} narrow={narrow} />)
          ) : (
            <p style={{ padding: 12, color: "var(--muted-foreground)", fontFamily: "inherit" }}>
              {events.length ? "No events match." : "Waiting for events. Chat with a bot, and its turns, model calls, and tools show here."}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function ConsoleIcon({ className, style }) {
  return (
    <svg className={className} style={style} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="m7 10 3 2-3 2" />
      <path d="M13 15h4" />
    </svg>
  );
}

export default function setup(app) {
  // Docked at the right of every screen, so events show beside whatever the owner does. Full screen at /console.
  app.nav({ label: "Console", path: "/", icon: ConsoleIcon, dock: true });
  app.route("/", ConsoleScreen);
}
