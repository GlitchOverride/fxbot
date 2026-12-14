import type { FxHookEvent, FxHooks } from "libfx";
import type { FxbotEvent } from "./plugin-api.ts";
import { sessionOf } from "./bot-tools.ts";

// fxbot's event stream (docs/_completed/phases/developer-console.md): libfx's own semantic events, its hooks, with
// what a provider's server says of each model call, and what plugins log and emit. It reaches the plugins that listen
// with the `event` hook. While none listens, it makes nothing: each libfx event and each request returns at once.

type Fetch = typeof fetch;
type From = { source: string; bot?: string };
// What a reply said of itself: its id, its usage, and Cerebras's `time_info`, in seconds; the provider's rate limits,
// from its `x-ratelimit-*` headers; and, for a refusal, its message.
type Served = { at: number; id?: string; usage?: Record<string, unknown>; timeInfo?: Record<string, unknown>; limits?: Record<string, string>; error?: string; provider?: string };

// A provider's rate limits as its headers say them, without `x-ratelimit-`, such as `remaining-tokens-minute`.
function limitsOf(headers: Headers) {
  const limits: Record<string, string> = {};
  headers.forEach((value, name) => {
    if (name.startsWith("x-ratelimit-") && Object.keys(limits).length < 16) limits[name.slice(12, 60)] = value.slice(0, 40);
  });
  return Object.keys(limits).length ? limits : undefined;
}

// A refusal's message: an OpenAI-style `error.message`, Cerebras's `message`, or the text.
function messageOf(text: string) {
  try {
    const json = JSON.parse(text);
    const said = json?.error?.message ?? json?.message ?? (typeof json?.error === "string" ? json.error : undefined);
    if (typeof said === "string") return said.slice(0, 300);
  } catch {}
  return text.trim().slice(0, 300) || undefined;
}

const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : undefined);
const round = (value: number) => Math.round(value * 10) / 10;

// Output tokens a second: as the server timed them, from `time_info.completion_time`, and as fxbot saw them arrive,
// from the first output to the end.
function speed(output: number | undefined, served: Served | undefined, wall: number | undefined) {
  const done = served?.usage ? (number(served.usage.completion_tokens) ?? number(served.usage.output_tokens)) : undefined;
  const tokens = done ?? output;
  const seconds = number(served?.timeInfo?.completion_time);
  return {
    server: tokens && seconds && seconds > 0 ? round(tokens / seconds) : null,
    wall: output && wall && wall > 0 ? round(output / (wall / 1000)) : null,
  };
}

// A reply, read as it passes for its id, usage, and time_info, from a Chat Completions or Responses body, streamed or
// whole. The body is the same bytes. `found` runs as soon as a chunk with usage or time_info passes, before the agent
// reads it: libfx ends a model call at the stream's last event, which over a real connection can be before the body
// closes, or it stops reading there. `done` runs when it has all been read.
function read(response: Response, done: (served: Served, firstAt: number | undefined) => void, found?: (served: Served) => void) {
  if (!response.body) return (done({ at: Date.now() }, undefined), response);
  const streamed = (response.headers.get("content-type") ?? "").includes("event-stream");
  const decoder = new TextDecoder();
  const served: Served = { at: 0, limits: limitsOf(response.headers) };
  let carry = "";
  let whole = "";
  let firstAt: number | undefined;
  const look = (text: string) => {
    if (!served.id) served.id = /"id"\s*:\s*"([^"]{1,200})"/.exec(text)?.[1];
    if (!text.includes('"usage"') && !text.includes('"time_info"')) return;
    try {
      const json = JSON.parse(text);
      const usage = json?.usage ?? json?.response?.usage;
      if (usage && typeof usage === "object") served.usage = usage;
      if (json?.time_info && typeof json.time_info === "object") served.timeInfo = json.time_info;
      if (served.usage || served.timeInfo) (served.at = Date.now()), found?.(served);
    } catch {}
  };
  const lines = (text: string, end: boolean) => {
    const parts = (carry + text).split("\n");
    carry = end ? "" : parts.pop()!;
    for (const line of parts) if (line.startsWith("data:")) look(line.slice(5).trim());
  };
  const body = response.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        firstAt ??= Date.now();
        const text = decoder.decode(chunk, { stream: true });
        if (streamed) lines(text, false);
        else if (whole.length < 4_000_000) whole += text;
        controller.enqueue(chunk);
      },
      flush() {
        const rest = decoder.decode();
        if (streamed) lines(rest + "\n", true);
        else look(whole + rest);
        if (!response.ok) served.error = messageOf(whole + rest);
        served.at ||= Date.now();
        done(served, firstAt);
      },
    }),
  );
  return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
}

// `whose` answers a session's bot, from what fxbot knows already.
export function createEvents(whose: (session: string) => string | undefined) {
  let deliver: ((event: FxbotEvent) => void) | null = null;
  let listening = () => false;
  let next = 1;
  // When each model call, tool call, and turn started, and a model call's first output, for their ms: kept until it
  // ends, and the oldest dropped past 2,000, for one that never ends.
  const started = new Map<string, number>();
  const first = new Map<string, number>();
  // Each model call's model, for its end.
  const models = new Map<string, string>();
  // What servers said of model calls, by reply id and session, until the call's end takes it.
  const served = new Map<string, Served>();
  const keep = <T>(map: Map<string, T>, key: string, value: T) => {
    map.set(key, value);
    if (map.size > 2000) map.delete(map.keys().next().value!);
  };
  const took = (key: string, at: number) => {
    const start = started.get(key);
    started.delete(key);
    return start === undefined ? undefined : at - start;
  };

  function emit(event: Omit<FxbotEvent, "id" | "at"> & { at?: number }) {
    if (!deliver || !listening()) return;
    deliver(Object.freeze({ ...event, id: next++, at: event.at ?? Date.now() }));
  }

  // One of libfx's events, from an agent's or an engine's hooks.
  function fromLibfx(event: FxHookEvent, from?: From) {
    if (!deliver || !listening()) return;
    const at = event.timestamp;
    const session = event.sessionId || null;
    const data: Record<string, unknown> = { ...event.data, turn: event.turnId };
    if (event.parentSessionId) data.parent = event.parentSessionId;
    if (event.type === "turn.start") started.set(`t:${event.turnId}`, at);
    if (event.type === "turn.end") data.ms = took(`t:${event.turnId}`, at);
    if (event.type.startsWith("model.")) {
      const key = `m:${event.executionId}:${(event.data as { modelCallId: number }).modelCallId}`;
      if (event.type === "model.start") {
        keep(started, key, at);
        keep(models, key, event.data.model);
        // The tools sent, by name: their schemas and descriptions are the bot's own.
        data.tools = event.data.tools.map((tool) => tool.name);
      }
      if (event.type === "model.output_start") keep(first, key, at);
      if (event.type === "model.end") {
        const firstAt = first.get(key);
        first.delete(key);
        data.model = models.get(key);
        models.delete(key);
        const ms = took(key, at);
        const id = event.data.generationId ?? undefined;
        const byId = id ? served.get(`g:${id}`) : undefined;
        const bySession = session ? served.get(`s:${session}`) : undefined;
        const said = byId ?? (bySession && ms !== undefined && bySession.at >= at - ms ? bySession : undefined);
        if (id) served.delete(`g:${id}`);
        if (session && said === bySession) served.delete(`s:${session}`);
        Object.assign(data, {
          ms,
          firstMs: firstAt !== undefined && ms !== undefined ? firstAt - (at - ms) : undefined,
          timeInfo: said?.timeInfo ?? null,
          speed: speed(event.data.usage?.outputTokens ?? undefined, said, firstAt !== undefined ? at - firstAt : undefined),
          ...(said?.provider ? { provider: said.provider } : {}),
          ...(said?.limits ? { limits: said.limits } : {}),
          ...(said?.error ? { message: said.error } : {}),
        });
      }
    }
    if (event.type === "tool.start") keep(started, `c:${session}:${event.data.call.callId}`, at);
    if (event.type === "tool.end") data.ms = took(`c:${session}:${event.data.call.callId}`, at);
    emit({ at, source: from?.source ?? event.type.split(".")[0], type: event.type, bot: from?.bot ?? (session ? (whose(session) ?? null) : null), session, data });
  }

  return {
    // The plugins' side: whether any listens, and how an event reaches them.
    attach(to: { listening: () => boolean; deliver: (event: FxbotEvent) => void }) {
      listening = to.listening;
      deliver = to.deliver;
    },
    listening: () => Boolean(deliver) && listening(),
    emit,
    // libfx's hooks for an agent or an engine, its events from `from` when a plugin asked.
    hooks: (from?: From): FxHooks => ({ onEvent: (event) => fromLibfx(event, from), onError: () => {} }),
    // An agent's fetch, whose replies are read for what the server says of each model call, for its model.end.
    served(fetch: Fetch, provider?: string): Fetch {
      return async (input, init) => {
        if (!deliver || !listening()) return fetch(input, init);
        const session = sessionOf(new Headers(init?.headers));
        const response = await fetch(input, init);
        // A refusal, such as a 429, is read whole before the agent's model call ends, so its message reaches that end.
        if (!response.ok) return read(response, (said) => session && keep(served, `s:${session}`, Object.assign(said, { provider })));
        // Kept when its usage or time_info passes, so the model call's end finds it. Not again when the body closes,
        // which can be after that end, so a later call in the session never takes it.
        return read(
          response,
          () => {},
          (said) => {
            said.provider = provider;
            if (said.id) keep(served, `g:${said.id}`, said);
            if (session) keep(served, `s:${session}`, said);
          },
        );
      };
    },
    // A plugin's own request to a provider, through fx.providers.fetch: an event of its own when it's done, a
    // `model.request` when it names a model.
    request(fetch: Fetch, from: From & { provider: string }): Fetch {
      return async (input, init) => {
        if (!deliver || !listening()) return fetch(input, init);
        const at = Date.now();
        const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
        let model: unknown;
        if (typeof init?.body === "string" && init.body.includes('"model"'))
          try {
            model = JSON.parse(init.body)?.model;
          } catch {}
        const event = { source: from.source, type: typeof model === "string" ? "model.request" : "request", bot: from.bot ?? null, session: null };
        const base = { provider: from.provider, path: url.pathname, ...(typeof model === "string" ? { model } : {}) };
        let response: Response;
        try {
          response = await fetch(input, init);
        } catch (error) {
          emit({ ...event, data: { ...base, ms: Date.now() - at, error: (error as Error).message } });
          throw error;
        }
        return read(response, (said, firstAt) => {
          const output = said.usage ? (number(said.usage.completion_tokens) ?? number(said.usage.output_tokens)) : undefined;
          const streamed = (response.headers.get("content-type") ?? "").includes("event-stream");
          emit({
            ...event,
            data: {
              ...base,
              status: response.status,
              ms: said.at - at,
              firstMs: streamed && firstAt ? firstAt - at : undefined,
              usage: said.usage ?? null,
              timeInfo: said.timeInfo ?? null,
              // A whole reply has no first output to time from: over its round trip, the queue and the prompt would
              // count as slow tokens. So only a streamed one has a wall speed.
              speed: speed(output, said, streamed && firstAt ? said.at - firstAt : undefined),
              ...(said.limits ? { limits: said.limits } : {}),
              ...(said.error ? { message: said.error } : {}),
            },
          });
        });
      };
    },
  };
}

export type Events = ReturnType<typeof createEvents>;
