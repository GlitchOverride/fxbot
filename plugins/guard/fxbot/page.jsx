// Guard in the app: its tab in Settings, with the model that checks, which checks run, the policy, the checks that
// weren't allowed, and the people it leaves alone.
import { useEffect, useState } from "react";
import { api, client, go, ui, useBots } from "@fxbot/app";

const call = async (path, method = "GET", body) => {
  const res = await api(path, { method, headers: body ? { "content-type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error ?? `${res.status}`);
  return json;
};
const when = (at) => new Date(at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const heading = "font-medium";
// The levels to offer when the model's list names none, as for a model models.dev doesn't know. Guard sends the one
// picked, and leaves it out if the model refuses it.
const ladder = ["none", "low", "medium", "high"];

function Model() {
  const [picked, setPicked] = useState(null);
  const [providers, setProviders] = useState([]);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [levels, setLevels] = useState(null);
  useEffect(() => {
    void call("model").then(setPicked, (e) => setError(e.message));
    void call("thinking").then(setLevels, (e) => setError(e.message));
    void client.providers.list().then((list) => setProviders(list.filter((p) => p.chat !== false)), () => {});
  }, []);
  if (!picked) return error ? <p className="text-sm text-destructive">{error}</p> : null;
  const save = (next) => {
    setPicked(next);
    setSaved(false);
    setError("");
    if (!next.provider || next.model) void call("model", "PUT", next).then(() => setSaved(true), (e) => setError(e.message));
  };
  const think = (next) => {
    setLevels(next);
    setSaved(false);
    setError("");
    void call("thinking", "PUT", next).then(() => setSaved(true), (e) => setError(e.message));
  };
  const gone = picked.provider && providers.length > 0 && !providers.some((p) => p.id === picked.provider);
  return (
    <section className="grid gap-2 text-sm" aria-label="Guard's model">
      <h2 className={heading}>Model</h2>
      <p className="text-muted-foreground">The model that checks, for every bot. A fast one keeps a turn quick: each risky call waits for it.</p>
      <ui.NativeSelect aria-label="Guard's provider" className="w-full" value={gone ? "" : picked.provider} onChange={(e) => save({ provider: e.target.value, model: "" })}>
        <ui.NativeSelectOption value="">Each bot's own model</ui.NativeSelectOption>
        {providers.map((p) => (
          <ui.NativeSelectOption key={p.id} value={p.id}>
            {p.name}
          </ui.NativeSelectOption>
        ))}
      </ui.NativeSelect>
      {picked.provider && !gone && <ui.ModelField id="guard-model" provider={picked.provider} value={picked.model} onChange={(model) => save({ ...picked, model })} placeholder="Pick a model" />}
      {/* An app still open from before 0.16.0's last build has no ThinkingField: the fields wait for a reload. */}
      {ui.ThinkingField && levels && !gone && (!picked.provider || picked.model) && (
        <>
          <ui.ThinkingField label="Thinking, first look" provider={picked.provider} model={picked.model} value={levels.first} onChange={(first) => think({ ...levels, first })} levels={ladder} />
          <ui.ThinkingField label="Thinking, a flag's second look" provider={picked.provider} model={picked.model} value={levels.second} onChange={(second) => think({ ...levels, second })} levels={ladder} />
          <p className="text-muted-foreground">How hard the model thinks before it answers. Every check takes a first look, and each risky call waits for it, so a low level keeps turns quick. A flag gets a second look, which must agree. Higher is slower, and costs more.</p>
        </>
      )}
      {saved && <p className="text-muted-foreground">Saved. The next check uses this.</p>}
      {picked.provider && !gone && !picked.model && <p className="text-muted-foreground">Pick a model to save this.</p>}
      {gone && <p className="text-destructive">That provider is gone, so checks fail and ask you. Pick another.</p>}
      {error && <p className="text-destructive">{error}</p>}
    </section>
  );
}

const switches = [
  ["messages", "Messages from others", "What people other than you say in a chat app, before a bot reads it."],
  ["calls", "Tool calls", "Each risky call, before it runs."],
  ["results", "Tool results", "What each call brings back, before a bot reads it, for text that tries to give it instructions."],
];
function Checks() {
  const [on, setOn] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => void call("switches").then(setOn, (e) => setError(e.message)), []);
  if (!on) return null;
  const flip = (name, value) => {
    setOn({ ...on, [name]: value });
    setError("");
    void call("switches", "PUT", { [name]: value }).then(setOn, (e) => (setError(e.message), setOn(on)));
  };
  return (
    <section className="grid gap-2 text-sm" aria-label="Checks">
      <h2 className={heading}>Checks</h2>
      {on.watch && <p className="text-muted-foreground">Watch is on: Guard only writes down what it would do.</p>}
      {switches.map(([name, label, about]) => (
        <label key={name} className="flex items-start justify-between gap-3 rounded-md border px-3 py-2">
          <span className="grid gap-0.5">
            <span>{label}</span>
            <span className="text-xs text-muted-foreground">{about}</span>
          </span>
          <ui.Switch aria-label={label} checked={on[name]} onCheckedChange={(value) => flip(name, value)} />
        </label>
      ))}
      {error && <p className="text-destructive">{error}</p>}
    </section>
  );
}

function Policy() {
  const [policy, setPolicy] = useState(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  useEffect(() => void call("policy").then((p) => (setPolicy(p), setText(p.text)), (e) => setError(e.message)), []);
  if (!policy) return null;
  const save = (next) => {
    setError("");
    setSaved(false);
    void call("policy", "PUT", { text: next }).then((p) => (setPolicy(p), setText(p.text), setSaved(true)), (e) => setError(e.message));
  };
  return (
    <section className="grid gap-2 text-sm" aria-label="Policy">
      <h2 className={heading}>Policy</h2>
      <p className="text-muted-foreground">What Guard checks against, in plain words. Guard's model reads it before each check.</p>
      <ui.Textarea aria-label="Guard's policy" className="font-mono text-xs" rows={14} value={text} maxLength={16000} onChange={(e) => (setText(e.target.value), setSaved(false))} />
      <div className="flex flex-wrap gap-2">
        <ui.Button type="button" size="sm" disabled={text === policy.text} onClick={() => save(text)}>
          Save
        </ui.Button>
        {policy.own && (
          <ui.Button type="button" size="sm" variant="ghost" onClick={() => save("")}>
            Back to the default
          </ui.Button>
        )}
      </div>
      {saved && <p className="text-muted-foreground">Saved. The next check uses it.</p>}
      {error && <p className="text-destructive">{error}</p>}
    </section>
  );
}

const verdicts = { held: "Held", quiet: "Left alone", asked: "Asked you", blocked: "Blocked", warned: "Warned the bot", withheld: "Withheld", dropped: "Dropped a flag", unchecked: "Couldn't check" };
const deciders = { floor: "a private address", taint: "an injection earlier in the turn", cap: "the call limit", blocks: "3 blocks", strikes: "strikes", model: "the model", limit: "the provider's rate limit", failed: "a failed check" };
function Recent() {
  const bots = useBots() ?? [];
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => void call("checks").then(setRows, (e) => setError(e.message)), []);
  if (!rows) return error ? <p className="text-sm text-destructive">{error}</p> : null;
  const name = (id) => bots.find((b) => b.id === id)?.name ?? "A bot";
  const open = (row) => go(row.session ? `/profiles/${row.bot}/sessions/${row.session}` : `/profiles/${row.bot}`);
  return (
    <section className="grid gap-2 text-sm" aria-label="Recent checks">
      <h2 className={heading}>Recent</h2>
      <p className="text-muted-foreground">The last 50 checks that weren't allowed, newest first.</p>
      {!rows.length && <p className="text-muted-foreground">None yet.</p>}
      <ul className="grid gap-2">
        {rows.map((row) => (
          <li key={row.id}>
            <button type="button" className="grid w-full gap-1 rounded-md border px-3 py-2 text-left hover:bg-accent" onClick={() => open(row)}>
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-medium">{verdicts[row.verdict] ?? row.verdict}</span>
                <span className="text-muted-foreground">
                  {name(row.bot)} · {row.kind === "message" ? row.target : row.kind === "result" ? `what ${row.target} brought back` : row.target} · {when(row.at)}
                  {row.watched ? " · watched" : ""}
                  {row.ms ? ` · ${row.ms} ms` : ""}
                </span>
              </span>
              <span className="text-xs text-muted-foreground">By {deciders[row.decided] ?? row.decided}{row.reason ? `: ${row.reason}` : "."}</span>
              {row.quote && (
                <span className="rounded-md bg-muted px-2 py-1 font-mono text-xs whitespace-pre-wrap" style={{ overflowWrap: "anywhere" }}>
                  {row.quote}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Quiet() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const read = () => call("quiet").then(setRows, (e) => setError(e.message));
  useEffect(() => void read(), []);
  if (!rows) return null;
  const clear = (person) => void call(`quiet/${encodeURIComponent(person)}`, "DELETE").then(read, (e) => setError(e.message));
  return (
    <section className="grid gap-2 text-sm" aria-label="Quiet">
      <h2 className={heading}>Quiet</h2>
      <p className="text-muted-foreground">People in chat apps whose messages Guard leaves, after too many it held.</p>
      {!rows.length && <p className="text-muted-foreground">No one.</p>}
      {rows.map((row) => (
        <div key={row.person} className="flex items-center justify-between gap-3 rounded-md border px-3 py-2">
          <span className="grid gap-0.5">
            <span className="font-mono text-xs">{row.person}</span>
            <span className="text-xs text-muted-foreground">Until {when(row.quiet_until)}</span>
          </span>
          <ui.Button type="button" size="sm" variant="outline" onClick={() => clear(row.person)}>
            Clear
          </ui.Button>
        </div>
      ))}
      {error && <p className="text-destructive">{error}</p>}
    </section>
  );
}

function Tab() {
  return (
    <div className="grid gap-6">
      <Model />
      <Checks />
      <Policy />
      <Recent />
      <Quiet />
    </div>
  );
}

export default function setup(app) {
  app.settings(Tab);
}
