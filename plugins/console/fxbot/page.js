let react = require("react");
let _fxbot_app = require("@fxbot/app");
let react_jsx_runtime = require("react/jsx-runtime");
// fxbot/page.jsx
const most = 5e3;
const savedSources = "fxbot.console.hidden";
const savedLevels = "fxbot.console.levels";
const savedTop = "fxbot.console.top";
async function call(path) {
	const res = await (0, _fxbot_app.api)(path);
	const answer = await res.json().catch(() => ({}));
	if (!res.ok) throw new Error(answer.error ?? `HTTP ${res.status}`);
	return answer;
}
const css = `
.fxc { --fxc-chat: #257de0; --fxc-guard: #f47230; --fxc-perm: #00b894; --fxc-other: var(--muted-foreground); --fxc-warn: #d97706; }
@media (prefers-color-scheme: dark) { .fxc { --fxc-chat: #338ced; --fxc-guard: #e76624; --fxc-perm: #00a888; --fxc-warn: #f59e0b; } }
@keyframes fxc-in { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
@keyframes fxc-glow { from { box-shadow: inset 3px 0 0 var(--src), inset 0 0 0 999px color-mix(in oklab, var(--src) 22%, transparent); } to { box-shadow: inset 3px 0 0 transparent, inset 0 0 0 999px transparent; } }
@keyframes fxc-fill { from { transform: scaleX(0); } to { transform: scaleX(1); } }
@keyframes fxc-pop { from { transform: scale(1.12); color: var(--src); } to { transform: none; } }
.fxc-new { animation: fxc-in 0.22s ease-out both, fxc-glow 1.6s ease-out both; }
.fxc-pop { display: inline-block; transform-origin: left bottom; animation: fxc-pop 0.6s ease-out both; }
.fxc-row:hover { background: color-mix(in oklab, var(--foreground) 4%, transparent); }
.fxc-open { animation: fxc-in 0.18s ease-out both; }
@media (prefers-reduced-motion: reduce) { .fxc *, .fxc *::before { animation: none !important; } }
`;
const chats = [
	"turn",
	"step",
	"model",
	"tool",
	"permission",
	"wait",
	"mcp",
	"delegation",
	"journal"
];
const isChat = (source) => chats.includes(source);
const pluginOf = (source) => source.startsWith("plugin.") ? source.slice(7) : null;
const title = (word) => word.charAt(0).toUpperCase() + word.slice(1).replace(/[-_](.)/g, (_, c) => ` ${c.toUpperCase()}`);
const sourceName = (source) => pluginOf(source) ? title(pluginOf(source)) : title(source);
const whoOf = (source) => isChat(source) ? "Chats" : sourceName(source);
const hue = (source) => isChat(source) ? "var(--fxc-chat)" : source === "plugin.guard" ? "var(--fxc-guard)" : source === "plugin.permissions" ? "var(--fxc-perm)" : "var(--fxc-other)";
const order = (a, b) => (isChat(a) ? chats.indexOf(a) : 99) - (isChat(b) ? chats.indexOf(b) : 99) || a.localeCompare(b);
const time = (at) => {
	const d = new Date(at);
	const two = (n) => String(n).padStart(2, "0");
	return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}.${String(d.getMilliseconds()).padStart(3, "0")}`;
};
const took = (n) => typeof n !== "number" ? "" : n < 1e3 ? `${Math.round(n)} ms` : `${(n / 1e3).toFixed(n < 1e4 ? 2 : 1)} s`;
const num = (n) => typeof n === "number" ? Math.round(n).toLocaleString() : "–";
const clip = (text, n = 200) => text.length > n ? `${text.slice(0, n - 1)}…` : text;
const output = (usage) => usage?.outputTokens ?? usage?.completion_tokens ?? usage?.output_tokens;
const input = (usage) => usage?.inputTokens ?? usage?.prompt_tokens ?? usage?.input_tokens;
const cached = (usage) => usage?.cacheReadTokens ?? usage?.prompt_tokens_details?.cached_tokens;
const failed = (d) => Boolean(d.error) || typeof d.status === "number" && d.status >= 400;
const join = (...parts) => parts.filter(Boolean).join(" · ");
const count = (n, word) => `${num(n)} ${n === 1 ? word : `${word}s`}`;
function runOf(d) {
	const tokens = output(d.usage);
	const rate = d.speed?.server ?? d.speed?.wall;
	if (!tokens || !rate) return null;
	return {
		tokens,
		rate,
		seconds: typeof d.timeInfo?.completion_time === "number" ? d.timeInfo.completion_time : tokens / rate,
		by: d.speed?.server != null ? "server" : "received"
	};
}
const refusals = {
	rate_limited: "the provider's rate limit",
	context_overflow: "too long for the model",
	auth: "the key was refused",
	network: "the network"
};
const why = (d) => d.message ?? refusals[d.error] ?? d.error ?? (d.status ? `HTTP ${d.status}` : "");
const decisions = {
	once: "allowed once",
	always: "allowed always",
	deny: "denied",
	policy_denied: "denied by a rule",
	permission_required: "needs the owner's permission"
};
const verdicts = {
	clean: "passed",
	allow: "allowed",
	ask: "asked you",
	asked: "asked you",
	block: "blocked",
	blocked: "blocked",
	held: "held",
	withheld: "withheld",
	unchecked: "not checked",
	dropped: "dropped"
};
function describe(e) {
	const d = e.data ?? {};
	const tool = d.call?.name ?? d.tool ?? "a tool";
	const tokens = (usage) => usage && join(input(usage) != null && `${num(input(usage))} tokens in${cached(usage) ? `, ${num(cached(usage))} cached` : ""}`, output(usage) != null && `${num(output(usage))} out`);
	switch (e.type) {
		case "log": return { title: d.line ?? "" };
		case "turn.start": return { title: d.resumed ? "Turn resumed" : "Turn started" };
		case "turn.end": return d.outcome && d.outcome !== "completed" ? {
			title: `Turn ${d.outcome}`,
			detail: join(d.error, took(d.ms))
		} : { title: `Turn finished${d.ms ? ` in ${took(d.ms)}` : ""}` };
		case "step.start": return { title: "Step started" };
		case "step.end": return { title: "Step finished" };
		case "model.start": return {
			title: `Asked ${d.model ?? "the model"}`,
			detail: join(d.purpose && d.purpose !== "agent" && d.purpose, d.messageCount != null && count(d.messageCount, "message"), d.tools?.length && count(d.tools.length, "tool"))
		};
		case "model.admitted": return { title: "The model call started" };
		case "model.output_start": return { title: "The first tokens came" };
		case "model.end":
			if (d.error) return {
				title: `${d.model ?? "The model"} failed: ${why(d)}`,
				detail: join(d.message && refusals[d.error], took(d.ms))
			};
			return {
				title: `${d.model ?? "The model"} answered`,
				detail: join(tokens(d.usage), d.firstMs != null && `first token at ${took(d.firstMs)}`, took(d.ms), d.finishReason && d.finishReason !== "stop" && d.finishReason),
				run: runOf(d)
			};
		case "model.request":
			if (d.status === 429) return {
				title: `${d.provider} refused it: rate limit`,
				detail: join(d.model, d.message, took(d.ms))
			};
			if (failed(d)) return {
				title: `${d.provider} answered ${d.status ? `HTTP ${d.status}` : "with an error"}`,
				detail: join(d.model, why(d), took(d.ms))
			};
			return {
				title: `${d.provider} · ${d.model}`,
				detail: join(tokens(d.usage), took(d.ms)),
				run: runOf(d)
			};
		case "request": return {
			title: `${d.provider} ${d.path ?? ""}`,
			detail: join(failed(d) ? why(d) : d.status && `HTTP ${d.status}`, took(d.ms))
		};
		case "tool.start": return { title: `${tool} started` };
		case "tool.end": return d.error || d.status === "failure" ? {
			title: `${tool} failed`,
			detail: join(d.error, took(d.ms))
		} : { title: `${tool} finished${d.ms != null ? ` in ${took(d.ms)}` : ""}` };
		case "tool.result": return { title: `${tool}'s result went to the model` };
		case "permission.start": return { title: `Permission asked for ${tool}` };
		case "permission.end": return {
			title: `${tool}: ${decisions[d.decision] ?? "decided"}`,
			detail: d.error
		};
		case "check": return {
			title: `Checked ${d.kind === "message" ? "a message" : `${d.target ?? "a tool"}'s ${d.kind === "result" ? "result" : "call"}`}: ${verdicts[d.verdict] ?? d.verdict ?? "checked"}${d.decided === "limit" ? ", for the provider's rate limit" : ""}`,
			detail: join(d.reason, d.watched && "watching this turn", took(d.ms))
		};
		case "card": return {
			title: `Card for ${tool}'s ${d.kind === "result" ? "result" : "call"}: ${d.state ?? ""}`,
			detail: d.reason
		};
		case "journal.commit": return {
			title: "Chat saved",
			detail: d.eventCount != null && count(d.eventCount, "event")
		};
		case "journal.restore": return { title: "Chat loaded" };
		default: return {
			title: e.type,
			detail: clip(JSON.stringify(d))
		};
	}
}
function tone(e) {
	const d = e.data ?? {};
	if (failed(d) || d.outcome === "failed" || d.status === "failure") return "error";
	if ([
		"block",
		"blocked",
		"withheld",
		"held",
		"denied"
	].includes(d.verdict) || d.state === "denied") return "error";
	if ([
		"asked",
		"ask",
		"dropped",
		"unchecked"
	].includes(d.verdict) || d.state === "open" || d.outcome === "cancelled" || d.cancelled || d.status === "cancelled") return "warn";
	if (d.finishReason === "length" || [
		"deny",
		"policy_denied",
		"permission_required"
	].includes(d.decision)) return "warn";
	return "";
}
const tones = {
	error: { background: "color-mix(in oklab, var(--destructive) 9%, transparent)" },
	warn: { background: "color-mix(in oklab, var(--fxc-warn) 11%, transparent)" }
};
const levels = [
	"error",
	"warn",
	"info",
	"verbose"
];
const levelNames = {
	error: "Errors",
	warn: "Warnings",
	info: "Info",
	verbose: "Verbose"
};
const quiet = [
	"step.start",
	"step.end",
	"model.start",
	"model.admitted",
	"model.output_start",
	"tool.start",
	"tool.result",
	"permission.start",
	"journal.commit",
	"journal.restore",
	"turn.start"
];
function levelOf(e) {
	const t = tone(e);
	if (t === "error") return "error";
	if (t === "warn") return "warn";
	if (quiet.includes(e.type) || e.type.startsWith("wait.") || e.type.startsWith("mcp.") || e.type === "turn.end" && !isChat(e.source)) return "verbose";
	return "info";
}
const median = (list) => {
	if (!list.length) return null;
	const sorted = [...list].sort((a, b) => a - b);
	return sorted[Math.floor(sorted.length / 2)];
};
const saved = (key, fallback) => {
	try {
		return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
	} catch {
		return fallback;
	}
};
function streams(events) {
	const all = /* @__PURE__ */ new Map();
	for (const e of events) {
		if (e.type !== "model.end" && e.type !== "model.request") continue;
		const d = e.data ?? {};
		const who = whoOf(e.source);
		const key = `${who}\0${d.model ?? ""}`;
		const s = all.get(key) ?? all.set(key, {
			key,
			who,
			model: d.model ?? "a model",
			source: e.source,
			provider: null,
			calls: []
		}).get(key);
		if (d.provider) s.provider = d.provider;
		s.calls.push({
			id: e.id,
			at: e.at,
			run: failed(d) ? null : runOf(d),
			wall: d.speed?.wall,
			ms: d.ms,
			failed: failed(d),
			why: why(d)
		});
	}
	return [...all.values()].sort((a, b) => a.who === "Chats" ? -1 : b.who === "Chats" ? 1 : a.who.localeCompare(b.who));
}
function Speed({ s, now, narrow }) {
	const ok = s.calls.filter((c) => c.run);
	const last = ok.at(-1);
	const recent = s.calls.slice(-40);
	const top = Math.max(1, ...recent.map((c) => c.run?.rate ?? 0));
	const minute = s.calls.filter((c) => now - c.at <= 6e4);
	const refused = minute.filter((c) => c.failed).length;
	const server = ok.filter((c) => c.run.by === "server").map((c) => c.run.rate);
	const wall = ok.map((c) => c.wall).filter((n) => typeof n === "number");
	const timer = last?.run.by === "server" ? `timed by ${s.provider ?? "the provider"}'s server` : "as fxbot received it";
	const bars = (width, height) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
		viewBox: `0 0 200 32`,
		width,
		height,
		preserveAspectRatio: "none",
		role: "img",
		"aria-label": `${s.who}'s last ${recent.length} calls`,
		style: { flexShrink: 0 },
		children: recent.map((c, i) => {
			const x = (40 - recent.length + i) * 5;
			if (c.failed) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
				x,
				y: 28,
				width: 3,
				height: 4,
				rx: 1,
				fill: "var(--destructive)",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("title", { children: `${time(c.at)} · refused: ${c.why}` })
			}, c.id);
			const h = c.run ? Math.max(2, c.run.rate / top * 30) : 2;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
				x,
				y: 32 - h,
				width: 3,
				height: h,
				rx: 1,
				fill: c.run ? "var(--src)" : "var(--border)",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("title", { children: c.run ? `${time(c.at)} · ${num(c.run.rate)} tokens a second · ${num(c.run.tokens)} tokens · ${took(c.ms)}` : `${time(c.at)} · no speed` })
			}, c.id);
		})
	});
	const stats = /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [join(server.length && `median ${num(median(server))} on the server`, wall.length && `${num(median(wall))} as received`, `${num(minute.length)} ${minute.length === 1 ? "call" : "calls"} in the last minute`), refused > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
		style: { color: "var(--destructive)" },
		children: ` · ${refused} refused`
	})] });
	const big = (size) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
		className: last ? "fxc-pop" : void 0,
		style: {
			fontSize: size,
			fontWeight: 650,
			letterSpacing: "-0.02em"
		},
		children: last ? num(last.run.rate) : "–"
	}, last?.id ?? "none");
	if (narrow) return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
		style: {
			"--src": hue(s.source),
			border: "1px solid var(--border)",
			borderRadius: 10,
			padding: "7px 10px",
			display: "grid",
			gap: 2,
			minWidth: 0
		},
		children: [
			/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: {
					display: "flex",
					alignItems: "center",
					gap: 6,
					fontSize: 12,
					minWidth: 0
				},
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { style: {
						width: 8,
						height: 8,
						borderRadius: 99,
						background: "var(--src)",
						flexShrink: 0
					} }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						style: { fontWeight: 600 },
						children: s.who
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						style: {
							color: "var(--muted-foreground)",
							overflow: "hidden",
							textOverflow: "ellipsis",
							whiteSpace: "nowrap",
							flex: 1
						},
						children: s.model
					}),
					bars(96, 18)
				]
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: {
					fontVariantNumeric: "tabular-nums",
					lineHeight: 1.15
				},
				title: last ? `Last call: ${num(last.run.tokens)} tokens in ${took(last.run.seconds * 1e3)}, ${timer}` : void 0,
				children: [big(22), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
					style: {
						fontSize: 12,
						marginLeft: 4,
						color: "var(--muted-foreground)"
					},
					children: ["tokens a second, ", last?.run.by === "server" ? `on ${s.provider ?? "the provider"}'s server` : "as received"]
				})]
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				style: {
					fontSize: 11,
					color: "var(--muted-foreground)",
					fontVariantNumeric: "tabular-nums"
				},
				children: stats
			})
		]
	});
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
		style: {
			"--src": hue(s.source),
			border: "1px solid var(--border)",
			borderRadius: 10,
			padding: "10px 12px",
			display: "grid",
			gap: 6,
			minWidth: 0
		},
		children: [
			/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: {
					display: "flex",
					alignItems: "center",
					gap: 6,
					fontSize: 12,
					minWidth: 0
				},
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { style: {
						width: 8,
						height: 8,
						borderRadius: 99,
						background: "var(--src)",
						flexShrink: 0
					} }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						style: { fontWeight: 600 },
						children: s.who
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						style: {
							color: "var(--muted-foreground)",
							overflow: "hidden",
							textOverflow: "ellipsis",
							whiteSpace: "nowrap"
						},
						children: s.model
					})
				]
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: {
					display: "flex",
					alignItems: "flex-end",
					gap: 12,
					justifyContent: "space-between"
				},
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					style: { minWidth: 0 },
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: {
							fontVariantNumeric: "tabular-nums",
							lineHeight: 1
						},
						children: [big(30), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							style: {
								fontSize: 13,
								marginLeft: 4,
								color: "var(--muted-foreground)"
							},
							children: "tokens a second"
						})]
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						style: {
							fontSize: 11,
							color: "var(--muted-foreground)",
							marginTop: 3
						},
						children: last ? `last call, ${num(last.run.tokens)} tokens in ${took(last.run.seconds * 1e3)}, ${timer}` : "no answer yet"
					})]
				}), bars(160, 32)]
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				style: {
					fontSize: 11,
					color: "var(--muted-foreground)",
					fontVariantNumeric: "tabular-nums"
				},
				children: stats
			})
		]
	});
}
function Activity({ events, now, narrow }) {
	const second = Math.floor(now / 1e3);
	const bins = Array.from({ length: 60 }, () => ({
		all: 0,
		bad: 0
	}));
	let tokens = 0;
	for (let i = events.length - 1; i >= 0; i--) {
		const e = events[i];
		const ago = second - Math.floor(e.at / 1e3);
		if (ago >= 60) break;
		if (ago < 0) continue;
		const bin = bins[59 - ago];
		bin.all++;
		if (tone(e) === "error") bin.bad++;
		if (ago < 10 && (e.type === "model.end" || e.type === "model.request")) tokens += output(e.data?.usage) ?? 0;
	}
	const top = Math.max(5, ...bins.map((b) => b.all));
	const perSecond = bins.slice(50).reduce((sum, b) => sum + b.all, 0) / 10;
	const swatch = (color) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { style: {
		display: "inline-block",
		width: 8,
		height: 8,
		borderRadius: 2,
		marginRight: 4,
		background: color
	} });
	const strip = (height) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
		viewBox: "0 0 600 40",
		width: "100%",
		height,
		preserveAspectRatio: "none",
		role: "img",
		"aria-label": "Events a second, the last minute",
		children: bins.map((b, i) => {
			const h = b.all / top * 38;
			const bad = b.bad / top * 38;
			const at = /* @__PURE__ */ new Date((second - 59 + i) * 1e3);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("g", { children: [
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("title", { children: `${time(at).slice(0, 8)} · ${b.all} events${b.bad ? `, ${b.bad} failed` : ""}` }),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
					x: i * 10,
					y: 0,
					width: 10,
					height: 40,
					fill: "transparent"
				}),
				b.all > b.bad && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
					x: i * 10 + 1,
					y: 40 - h,
					width: 8,
					height: Math.max(0, h - bad - (bad ? 2 : 0)),
					rx: 2,
					fill: "color-mix(in oklab, var(--foreground) 35%, transparent)"
				}),
				b.bad > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
					x: i * 10 + 1,
					y: 40 - bad,
					width: 8,
					height: bad,
					rx: 2,
					fill: "var(--destructive)"
				})
			] }, second - 59 + i);
		})
	});
	if (narrow) return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
		style: {
			border: "1px solid var(--border)",
			borderRadius: 10,
			padding: "7px 10px",
			display: "grid",
			gap: 3,
			fontVariantNumeric: "tabular-nums"
		},
		children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
			style: {
				display: "flex",
				alignItems: "center",
				gap: 10
			},
			children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				style: { whiteSpace: "nowrap" },
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					style: {
						fontSize: 22,
						fontWeight: 650
					},
					children: perSecond < 10 ? perSecond.toFixed(1) : num(perSecond)
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					style: {
						fontSize: 12,
						marginLeft: 4,
						color: "var(--muted-foreground)"
					},
					children: "events a second"
				})]
			}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				style: {
					flex: 1,
					minWidth: 0
				},
				children: strip(24)
			})]
		}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
			style: {
				display: "flex",
				gap: 10,
				fontSize: 11,
				color: "var(--muted-foreground)",
				flexWrap: "wrap"
			},
			children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				style: {
					color: "var(--foreground)",
					fontWeight: 600
				},
				children: num(tokens / 10)
			}), " tokens a second from the models, both over 10 s"] }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				style: { marginLeft: "auto" },
				children: [
					swatch("color-mix(in oklab, var(--foreground) 35%, transparent)"),
					"events ",
					swatch("var(--destructive)"),
					"failed"
				]
			})]
		})]
	});
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
		style: {
			border: "1px solid var(--border)",
			borderRadius: 10,
			padding: "10px 12px",
			display: "grid",
			gap: 6
		},
		children: [
			/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: {
					display: "flex",
					justifyContent: "space-between",
					alignItems: "baseline",
					gap: 12,
					flexWrap: "wrap",
					fontVariantNumeric: "tabular-nums"
				},
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					style: {
						fontSize: narrow ? 22 : 26,
						fontWeight: 650
					},
					children: perSecond < 10 ? perSecond.toFixed(1) : num(perSecond)
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					style: {
						fontSize: 13,
						marginLeft: 4,
						color: "var(--muted-foreground)"
					},
					children: "events a second"
				})] }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					style: {
						fontSize: 12,
						color: "var(--muted-foreground)"
					},
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						style: {
							color: "var(--foreground)",
							fontWeight: 600
						},
						children: num(tokens / 10)
					}), " tokens a second from the models, both over the last 10 s"]
				})]
			}),
			strip(40),
			/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: {
					display: "flex",
					gap: 12,
					fontSize: 11,
					color: "var(--muted-foreground)"
				},
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { style: {
						display: "inline-block",
						width: 8,
						height: 8,
						borderRadius: 2,
						marginRight: 4,
						background: "color-mix(in oklab, var(--foreground) 35%, transparent)"
					} }), "events"] }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { style: {
						display: "inline-block",
						width: 8,
						height: 8,
						borderRadius: 2,
						marginRight: 4,
						background: "var(--destructive)"
					} }), "failed or refused"] }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						style: { marginLeft: "auto" },
						children: "a minute ago → now"
					})
				]
			})
		]
	});
}
function limitRows(events) {
	const latest = /* @__PURE__ */ new Map();
	for (let i = events.length - 1; i >= 0 && latest.size < 4; i--) {
		const d = events[i].data ?? {};
		if (!d.limits) continue;
		const who = d.provider ?? d.model ?? "The provider";
		if (!latest.has(who)) latest.set(who, {
			at: events[i].at,
			limits: d.limits
		});
	}
	const rows = [];
	for (const [who, { at, limits }] of latest) for (const [name, left] of Object.entries(limits)) {
		if (!name.startsWith("remaining-")) continue;
		const what = name.slice(10);
		const cap = Number(limits[`limit-${what}`]);
		if (!(cap > 0) || !Number.isFinite(Number(left))) continue;
		const [unit, per] = what.split("-");
		const span = per === "minute" ? "this minute" : per === "day" ? "today" : per === "hour" ? "this hour" : per ? `this ${per}` : "";
		rows.push({
			key: `${who} ${what}`,
			who,
			at,
			left: Number(left),
			cap,
			label: `${unit ?? what} ${span}`.trim()
		});
	}
	return rows.sort((a, b) => a.left / a.cap - b.left / b.cap);
}
function Limits({ events, narrow }) {
	const rows = limitRows(events);
	if (!rows.length) return null;
	return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
		style: {
			border: "1px solid var(--border)",
			borderRadius: 10,
			padding: narrow ? "6px 10px" : "8px 12px",
			display: "grid",
			gap: narrow ? 4 : 6,
			alignContent: "start",
			fontSize: narrow ? 11 : 12
		},
		children: rows.map((r) => {
			const share = Math.max(0, Math.min(1, r.left / r.cap));
			const color = share < .05 ? "var(--destructive)" : share < .2 ? "var(--fxc-warn)" : "color-mix(in oklab, var(--foreground) 55%, transparent)";
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: {
					display: "grid",
					gap: 3
				},
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					style: {
						display: "flex",
						justifyContent: "space-between",
						gap: 8,
						fontVariantNumeric: "tabular-nums"
					},
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							style: { fontWeight: 600 },
							children: r.who
						}),
						" ",
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							style: { color: "var(--muted-foreground)" },
							children: ["limit, ", r.label]
						})
					] }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						style: { whiteSpace: "nowrap" },
						children: [
							num(r.left),
							" of ",
							num(r.cap),
							" left"
						]
					})]
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					style: {
						height: 6,
						borderRadius: 99,
						background: "color-mix(in oklab, var(--foreground) 8%, transparent)",
						overflow: "hidden"
					},
					title: `As of ${time(r.at)}`,
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", { style: {
						height: "100%",
						width: `${share * 100}%`,
						background: color,
						borderRadius: 99,
						transition: "width 0.4s ease-out"
					} })
				})]
			}, r.key);
		})
	});
}
function Summary({ speeds, events, now }) {
	let recent = 0;
	for (let i = events.length - 1; i >= 0 && now - events[i].at < 1e4; i--) recent++;
	const perSecond = recent / 10;
	const refused = speeds.reduce((n, s) => n + s.calls.filter((c) => c.failed && now - c.at <= 6e4).length, 0);
	const tight = limitRows(events)[0];
	const muted = { color: "var(--muted-foreground)" };
	const strong = {
		fontWeight: 650,
		fontSize: 14
	};
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
		style: {
			display: "flex",
			flexWrap: "wrap",
			alignItems: "baseline",
			columnGap: 14,
			rowGap: 2,
			minWidth: 0,
			fontVariantNumeric: "tabular-nums"
		},
		children: [
			speeds.map((s) => {
				const last = s.calls.findLast((c) => c.run);
				return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
					style: {
						"--src": hue(s.source),
						whiteSpace: "nowrap"
					},
					title: `${s.who} on ${s.model}: the last call's tokens a second`,
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { style: {
							display: "inline-block",
							width: 8,
							height: 8,
							borderRadius: 99,
							background: "var(--src)",
							marginRight: 5
						} }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							style: { fontWeight: 600 },
							children: s.who
						}),
						" ",
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: last ? "fxc-pop" : void 0,
							style: strong,
							children: last ? num(last.run.rate) : "–"
						}, last?.id ?? "none"),
						" ",
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							style: muted,
							children: "tok/s"
						})
					]
				}, s.key);
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				style: { whiteSpace: "nowrap" },
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						style: strong,
						children: perSecond < 10 ? perSecond.toFixed(1) : num(perSecond)
					}),
					" ",
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						style: muted,
						children: "events a second"
					})
				]
			}),
			refused > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				style: {
					color: "var(--destructive)",
					whiteSpace: "nowrap"
				},
				children: [num(refused), " refused this minute"]
			}),
			tight && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				style: {
					whiteSpace: "nowrap",
					color: tight.left / tight.cap < .05 ? "var(--destructive)" : tight.left / tight.cap < .2 ? "var(--fxc-warn)" : void 0
				},
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						style: muted,
						children: [
							tight.who,
							" ",
							tight.label
						]
					}),
					" ",
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						style: { fontWeight: 600 },
						children: num(tight.left)
					}),
					" ",
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						style: muted,
						children: [
							"of ",
							num(tight.cap),
							" left"
						]
					})
				]
			})
		]
	});
}
function Choose({ label, all, names = {}, off, setOff, dot }) {
	const { Button, Checkbox, Popover, PopoverTrigger, PopoverContent } = _fxbot_app.ui;
	const flip = (item) => setOff(off.includes(item) ? off.filter((s) => s !== item) : [...off, item]);
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(Popover, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(PopoverTrigger, {
		asChild: true,
		children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(Button, {
			size: "sm",
			variant: "outline",
			children: [label, " ▾"]
		})
	}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(PopoverContent, {
		align: "start",
		style: {
			width: 240,
			padding: 8
		},
		children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
			style: {
				display: "flex",
				gap: 6,
				paddingBottom: 6,
				borderBottom: "1px solid var(--border)",
				marginBottom: 6
			},
			children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Button, {
				size: "sm",
				variant: "ghost",
				onClick: () => setOff([]),
				children: "All"
			}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Button, {
				size: "sm",
				variant: "ghost",
				onClick: () => setOff(all),
				children: "None"
			})]
		}), all.length ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
			style: {
				display: "grid",
				gap: 2,
				maxHeight: 320,
				overflowY: "auto"
			},
			children: all.map((item) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
				style: {
					display: "flex",
					alignItems: "center",
					gap: 8,
					padding: "4px 6px",
					borderRadius: 6,
					cursor: "pointer",
					fontSize: 13
				},
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Checkbox, {
						checked: !off.includes(item),
						onCheckedChange: () => flip(item)
					}),
					dot && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { style: {
						width: 8,
						height: 8,
						borderRadius: 99,
						background: dot(item),
						flexShrink: 0
					} }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: names[item] ?? item }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: (event) => (event.preventDefault(), setOff(all.filter((s) => s !== item))),
						style: {
							marginLeft: "auto",
							fontSize: 11,
							color: "var(--muted-foreground)",
							background: "none",
							border: 0,
							cursor: "pointer"
						},
						children: "only"
					})
				]
			}, item))
		}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
			style: {
				fontSize: 13,
				color: "var(--muted-foreground)",
				padding: 6
			},
			children: "No events yet."
		})]
	})] });
}
function Run({ run, scale, fresh }) {
	const seconds = Math.min(6, Math.max(.08, run.seconds));
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
		style: {
			display: "grid",
			justifyItems: "end",
			gap: 3,
			fontVariantNumeric: "tabular-nums"
		},
		title: `${num(run.tokens)} tokens in ${took(run.seconds * 1e3)}, ${run.by === "server" ? "timed by the provider's server" : "as fxbot received them"}`,
		children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
			style: {
				fontWeight: 600,
				whiteSpace: "nowrap"
			},
			children: [
				num(run.rate),
				" ",
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					style: {
						fontWeight: 400,
						color: "var(--muted-foreground)"
					},
					children: "tok/s"
				})
			]
		}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
			style: {
				display: "block",
				width: 80,
				height: 4,
				borderRadius: 99,
				background: "color-mix(in oklab, var(--foreground) 8%, transparent)",
				overflow: "hidden"
			},
			children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { style: {
				display: "block",
				height: "100%",
				width: `${Math.max(4, Math.min(100, run.rate / scale * 100))}%`,
				background: "var(--src)",
				borderRadius: 99,
				transformOrigin: "left",
				animation: fresh ? `fxc-fill ${seconds}s linear both` : void 0
			} })
		})]
	});
}
function Row({ event, bot, open, toggle, narrow, fresh, scale }) {
	const { title: what, detail, run } = describe(event);
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
		className: fresh ? "fxc-row fxc-new" : "fxc-row",
		style: {
			"--src": hue(event.source),
			borderBottom: "1px solid var(--border)",
			...tones[tone(event)] ?? {}
		},
		children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
			type: "button",
			onClick: toggle,
			style: {
				display: "grid",
				gridTemplateColumns: narrow ? "minmax(0, 1fr) auto" : "88px minmax(0, 1fr) auto",
				gap: narrow ? 8 : 12,
				alignItems: "center",
				width: "100%",
				textAlign: "left",
				padding: "6px 10px",
				background: "none",
				border: 0,
				cursor: "pointer",
				color: "inherit",
				font: "inherit"
			},
			children: [
				!narrow && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					style: {
						fontFamily: "var(--font-mono, ui-monospace, monospace)",
						fontSize: 11,
						color: "var(--muted-foreground)"
					},
					children: time(event.at)
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
					style: {
						display: "grid",
						gap: 1,
						minWidth: 0
					},
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							style: {
								display: "flex",
								alignItems: "center",
								gap: 6,
								minWidth: 0,
								fontSize: 11,
								color: "var(--muted-foreground)"
							},
							children: [
								narrow && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									style: {
										fontFamily: "var(--font-mono, ui-monospace, monospace)",
										flexShrink: 0
									},
									children: time(event.at)
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { style: {
									width: 7,
									height: 7,
									borderRadius: 99,
									background: "var(--src)",
									flexShrink: 0
								} }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									style: { flexShrink: 0 },
									children: sourceName(event.source)
								}),
								bot && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
									style: {
										overflow: "hidden",
										textOverflow: "ellipsis",
										whiteSpace: "nowrap"
									},
									children: ["· ", bot]
								})
							]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							style: {
								fontSize: 13,
								fontWeight: 500,
								overflow: "hidden",
								textOverflow: "ellipsis",
								whiteSpace: open ? "normal" : "nowrap",
								wordBreak: "break-word"
							},
							children: what
						}),
						detail && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							style: {
								fontSize: 12,
								color: "var(--muted-foreground)",
								overflow: "hidden",
								textOverflow: "ellipsis",
								whiteSpace: open ? "normal" : "nowrap",
								wordBreak: "break-word"
							},
							children: detail
						})
					]
				}),
				run ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Run, {
					run,
					scale,
					fresh
				}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {})
			]
		}), open && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", {
			style: {
				margin: 0,
				padding: "4px 10px 10px",
				whiteSpace: "pre-wrap",
				wordBreak: "break-word",
				fontSize: 11,
				color: "var(--muted-foreground)",
				fontFamily: "var(--font-mono, ui-monospace, monospace)"
			},
			children: JSON.stringify(event, null, 2)
		})]
	});
}
function ConsoleScreen() {
	const { Button, Header, Input } = _fxbot_app.ui;
	const bots = (0, _fxbot_app.useBots)() ?? [];
	const nameOf = (id) => bots.find((b) => b.id === id)?.name;
	const [events, setEvents] = (0, react.useState)([]);
	const [error, setError] = (0, react.useState)("");
	const [paused, setPaused] = (0, react.useState)(false);
	const [text, setText] = (0, react.useState)("");
	const [opened, setOpened] = (0, react.useState)(() => /* @__PURE__ */ new Set());
	const [hidden, setHiddenState] = (0, react.useState)(() => saved(savedSources, []));
	const [offLevels, setOffLevelsState] = (0, react.useState)(() => saved(savedLevels, ["verbose"]));
	const setHidden = (next) => (setHiddenState(next), localStorage.setItem(savedSources, JSON.stringify(next)));
	const setOffLevels = (next) => (setOffLevelsState(next), localStorage.setItem(savedLevels, JSON.stringify(next)));
	const [open, setOpenState] = (0, react.useState)(() => saved(savedTop, true));
	const setOpen = (next) => (setOpenState(next), localStorage.setItem(savedTop, JSON.stringify(next)));
	const at = (0, react.useRef)({
		run: null,
		last: 0,
		floor: 0,
		since: Infinity
	});
	const queue = (0, react.useRef)([]);
	const frameId = (0, react.useRef)(0);
	const list = (0, react.useRef)(null);
	const stuck = (0, react.useRef)(true);
	const frame = (0, react.useRef)(null);
	const [narrow, setNarrow] = (0, react.useState)(false);
	(0, react.useEffect)(() => {
		const watch = new ResizeObserver(([entry]) => setNarrow(entry.contentRect.width < 720));
		watch.observe(frame.current);
		return () => watch.disconnect();
	}, []);
	const skew = (0, react.useRef)(0);
	const [now, setNow] = (0, react.useState)(Date.now());
	(0, react.useEffect)(() => {
		const tick = setInterval(() => setNow(Date.now() + skew.current), 500);
		return () => clearInterval(tick);
	}, []);
	const play = () => {
		frameId.current = 0;
		const t = performance.now();
		const due = [];
		if (queue.current.length > 1500) due.push(...queue.current.splice(0).map((q) => q.event));
		else while (queue.current.length && queue.current[0].due <= t) due.push(queue.current.shift().event);
		if (due.length) setEvents((had) => [...had, ...due].slice(-5e3));
		if (queue.current.length) frameId.current = requestAnimationFrame(play);
	};
	(0, react.useEffect)(() => () => cancelAnimationFrame(frameId.current), []);
	(0, react.useEffect)(() => {
		if (paused) return;
		let stop = false;
		let timer;
		const poll = async () => {
			try {
				const answer = await call(`events?after=${at.current.run ? at.current.last : 0}`);
				if (stop) return;
				if (typeof answer.now === "number") skew.current = answer.now - Date.now();
				const fresh = answer.run !== at.current.run;
				at.current.run = answer.run;
				at.current.last = answer.last;
				const add = answer.events.filter((e) => e.id > at.current.floor || fresh);
				if (fresh) {
					at.current.floor = 0;
					at.current.since = answer.last;
					queue.current = [];
					setEvents(add.slice(-5e3));
				} else if (add.length) {
					const base = add[0].at;
					const span = add.at(-1).at - base;
					const squeeze = span > 900 ? 900 / span : 1;
					const step = Math.min(40, 900 / add.length);
					const start = Math.max(performance.now(), (queue.current.at(-1)?.due ?? 0) + step);
					let prev = -Infinity;
					for (const event of add) {
						prev = Math.max(start + (event.at - base) * squeeze, prev + step);
						queue.current.push({
							event,
							due: prev
						});
					}
					if (queue.current.length > most) queue.current.splice(0, queue.current.length - most);
					if (!frameId.current) frameId.current = requestAnimationFrame(play);
				}
				setError("");
				timer = setTimeout(poll, answer.events.length >= 1e3 ? 0 : 1e3);
			} catch (e) {
				if (stop) return;
				setError(e.message);
				timer = setTimeout(poll, 3e3);
			}
		};
		poll();
		return () => (stop = true, clearTimeout(timer));
	}, [paused]);
	const seen = (0, react.useMemo)(() => [...new Set(events.map((e) => e.source))].sort(order), [events]);
	const chosen = (0, react.useMemo)(() => events.filter((e) => !hidden.includes(e.source)), [events, hidden]);
	const needle = text.trim().toLowerCase();
	const shown = (0, react.useMemo)(() => {
		const leveled = chosen.filter((e) => !offLevels.includes(levelOf(e)));
		if (!needle) return leveled.slice(-600);
		return leveled.filter((e) => {
			const { title: what, detail } = describe(e);
			return `${sourceName(e.source)} ${e.type} ${nameOf(e.bot) ?? ""} ${what} ${detail ?? ""} ${JSON.stringify(e.data)}`.toLowerCase().includes(needle);
		}).slice(-600);
	}, [
		chosen,
		offLevels,
		needle,
		bots
	]);
	const speeds = (0, react.useMemo)(() => streams(chosen), [chosen]);
	const scale = (0, react.useMemo)(() => Math.max(100, ...shown.map((e) => runOf(e.data ?? {})?.rate ?? 0)), [shown]);
	const counts = (0, react.useMemo)(() => {
		let errors = 0;
		let warnings = 0;
		for (const e of chosen) {
			const l = levelOf(e);
			if (l === "error") errors++;
			else if (l === "warn") warnings++;
		}
		return {
			errors,
			warnings
		};
	}, [chosen]);
	(0, react.useEffect)(() => {
		const el = list.current;
		if (el && stuck.current) el.scrollTop = el.scrollHeight;
	}, [shown]);
	const scrolled = () => {
		const el = list.current;
		stuck.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
	};
	const toggle = (id) => setOpened((had) => had.has(id) ? (had.delete(id), new Set(had)) : new Set(had).add(id));
	const clear = () => {
		at.current.floor = at.current.last;
		queue.current = [];
		setEvents([]);
		setOpened(/* @__PURE__ */ new Set());
	};
	const levelLabel = offLevels.length === 0 ? "All levels" : levels.filter((l) => !offLevels.includes(l)).map((l) => levelNames[l]).join(", ") || "No levels";
	const on = seen.filter((s) => !hidden.includes(s));
	const sourceLabel = !seen.length ? "Sources" : on.length === seen.length ? "All sources" : on.length === 1 ? sourceName(on[0]) : `${on.length} of ${seen.length} sources`;
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
		ref: frame,
		className: "fxc",
		style: {
			display: "flex",
			flexDirection: "column",
			height: "100%",
			minHeight: 0
		},
		children: [
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("style", { children: css }),
			/* @__PURE__ */ (0, react_jsx_runtime.jsxs)(Header, {
				title: "Console",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Button, {
					size: "sm",
					variant: "ghost",
					onClick: () => setPaused(!paused),
					children: paused ? "Resume" : "Pause"
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Button, {
					size: "sm",
					variant: "ghost",
					onClick: clear,
					children: "Clear"
				})]
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: {
					display: "flex",
					flexDirection: "column",
					gap: 10,
					flex: 1,
					minHeight: 0,
					padding: "0 12px max(12px, env(safe-area-inset-bottom))",
					overflow: "hidden"
				},
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: {
							display: "flex",
							flexDirection: "column",
							gap: 6,
							flexShrink: 0,
							...narrow && open ? { maxHeight: "44%" } : {}
						},
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							"aria-expanded": open,
							"aria-controls": "fxc-top",
							onClick: () => setOpen(!open),
							className: "fxc-row",
							title: open ? "Fold the speeds, activity, and limits to one line" : "Show the speeds, activity, and limits",
							style: {
								display: "flex",
								alignItems: "center",
								gap: 8,
								width: "100%",
								textAlign: "left",
								font: "inherit",
								fontSize: 12,
								color: "inherit",
								background: "none",
								cursor: "pointer",
								flexShrink: 0,
								border: open ? "1px solid transparent" : "1px solid var(--border)",
								borderRadius: 10,
								padding: open ? "1px 4px" : "7px 10px"
							},
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
									viewBox: "0 0 16 16",
									width: 12,
									height: 12,
									"aria-hidden": "true",
									style: {
										flexShrink: 0,
										transform: open ? "rotate(90deg)" : "none",
										transition: "transform 0.15s ease-out",
										color: "var(--muted-foreground)"
									},
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
										d: "M6 3.5 10.5 8 6 12.5",
										fill: "none",
										stroke: "currentColor",
										strokeWidth: "1.8",
										strokeLinecap: "round",
										strokeLinejoin: "round"
									})
								}),
								open ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									style: { color: "var(--muted-foreground)" },
									children: "Speeds, activity, and limits"
								}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Summary, {
									speeds,
									events: chosen,
									now
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									style: {
										marginLeft: "auto",
										paddingLeft: 8,
										color: "var(--muted-foreground)",
										flexShrink: 0
									},
									children: open ? "Hide" : "Show"
								})
							]
						}), open && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							id: "fxc-top",
							className: "fxc-open",
							style: {
								display: "grid",
								gap: 8,
								minHeight: 0,
								...narrow ? { overflowY: "auto" } : {}
							},
							children: [speeds.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								style: {
									display: "grid",
									gap: 8,
									gridTemplateColumns: narrow ? "minmax(0, 1fr)" : "repeat(auto-fill, minmax(300px, 1fr))"
								},
								children: speeds.map((s) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Speed, {
									s,
									now,
									narrow
								}, s.key))
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								style: {
									display: "grid",
									gap: 8,
									gridTemplateColumns: narrow ? "minmax(0, 1fr)" : "minmax(0, 2fr) minmax(0, 1fr)"
								},
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Activity, {
									events: chosen,
									now,
									narrow
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Limits, {
									events: chosen,
									narrow
								})]
							})]
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: {
							display: "flex",
							gap: 8,
							alignItems: "center",
							flexWrap: "wrap",
							flexShrink: 0
						},
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Choose, {
								label: levelLabel,
								all: levels,
								names: levelNames,
								off: offLevels,
								setOff: setOffLevels
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Choose, {
								label: sourceLabel,
								all: seen,
								names: Object.fromEntries(seen.map((s) => [s, sourceName(s)])),
								off: hidden,
								setOff: setHidden,
								dot: hue
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Input, {
								value: text,
								onChange: (e) => setText(e.target.value),
								placeholder: "Filter",
								style: {
									maxWidth: 220,
									height: 32
								}
							}),
							counts.errors > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setOffLevels([
									"warn",
									"info",
									"verbose"
								]),
								style: {
									fontSize: 12,
									color: "var(--destructive)",
									background: "none",
									border: 0,
									cursor: "pointer",
									padding: 0
								},
								children: [
									num(counts.errors),
									" ",
									counts.errors === 1 ? "error" : "errors"
								]
							}),
							counts.warnings > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setOffLevels([
									"error",
									"info",
									"verbose"
								]),
								style: {
									fontSize: 12,
									color: "var(--fxc-warn)",
									background: "none",
									border: 0,
									cursor: "pointer",
									padding: 0
								},
								children: [
									num(counts.warnings),
									" ",
									counts.warnings === 1 ? "warning" : "warnings"
								]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								style: {
									fontSize: 12,
									color: "var(--muted-foreground)"
								},
								children: [
									num(shown.length),
									" of ",
									num(events.length),
									" events",
									paused ? ", paused" : ""
								]
							}),
							error && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								style: {
									fontSize: 12,
									color: "var(--destructive)"
								},
								children: error
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						ref: list,
						role: "log",
						"aria-label": "Events",
						onScroll: scrolled,
						style: {
							flex: 1,
							minHeight: 120,
							overflowY: "auto",
							border: "1px solid var(--border)",
							borderRadius: 10
						},
						children: shown.length ? shown.map((event) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Row, {
							event,
							bot: nameOf(event.bot),
							open: opened.has(event.id),
							toggle: () => toggle(event.id),
							narrow,
							fresh: event.id > at.current.since,
							scale
						}, event.id)) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							style: {
								padding: 12,
								fontSize: 13,
								color: "var(--muted-foreground)"
							},
							children: events.length ? "No events match." : "Waiting for events. Chat with a bot, and its turns, model calls, and tools show here."
						})
					})
				]
			})
		]
	});
}
function ConsoleIcon({ className, style }) {
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
		className,
		style,
		viewBox: "0 0 24 24",
		fill: "none",
		stroke: "currentColor",
		strokeWidth: "2",
		strokeLinecap: "round",
		strokeLinejoin: "round",
		"aria-hidden": "true",
		children: [
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
				x: "3",
				y: "4",
				width: "18",
				height: "16",
				rx: "2"
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "m7 10 3 2-3 2" }),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M13 15h4" })
		]
	});
}
function setup(app) {
	app.nav({
		label: "Console",
		path: "/",
		icon: ConsoleIcon,
		dock: true
	});
	app.route("/", ConsoleScreen);
}
module.exports = setup;
