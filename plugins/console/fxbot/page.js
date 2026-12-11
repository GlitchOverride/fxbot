let react = require("react");
let _fxbot_app = require("@fxbot/app");
let react_jsx_runtime = require("react/jsx-runtime");
// fxbot/page.jsx
const saved = "fxbot.console.hidden";
async function call(path) {
	const res = await (0, _fxbot_app.api)(path);
	const answer = await res.json().catch(() => ({}));
	if (!res.ok) throw new Error(answer.error ?? `HTTP ${res.status}`);
	return answer;
}
const order = [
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
const rank = (source) => order.includes(source) ? order.indexOf(source) : order.length;
const bySource = (a, b) => rank(a) - rank(b) || a.localeCompare(b);
const time = (at) => {
	const d = new Date(at);
	const two = (n) => String(n).padStart(2, "0");
	return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}.${String(d.getMilliseconds()).padStart(3, "0")}`;
};
const ms = (n) => typeof n === "number" ? n >= 1e4 ? `${(n / 1e3).toFixed(1)} s` : `${Math.round(n)} ms` : "";
const num = (n) => typeof n === "number" ? n.toLocaleString() : "–";
const clip = (text, n = 160) => text.length > n ? `${text.slice(0, n - 1)}…` : text;
const output = (usage) => usage?.outputTokens ?? usage?.completion_tokens ?? usage?.output_tokens;
const isModel = (e) => e.type === "model.end" || e.type === "model.request";
function summary(e) {
	const d = e.data ?? {};
	const speed = d.speed?.server != null ? `${num(d.speed.server)} tok/s server` : d.speed?.wall != null ? `${num(d.speed.wall)} tok/s wall` : "";
	const parts = (...list) => list.filter(Boolean).join(" · ");
	switch (e.type) {
		case "log": return d.line;
		case "turn.start": return parts(d.resumed && "resumed");
		case "turn.end": return parts(d.outcome, d.error, ms(d.ms));
		case "model.start": return parts(d.model, d.purpose, `${d.messageCount} messages`, d.tools?.length ? `${d.tools.length} tools` : "");
		case "model.end": return parts(d.error ?? d.finishReason, d.usage && `${num(d.usage.inputTokens)} in, ${num(d.usage.outputTokens)} out`, speed, d.firstMs != null && `first ${ms(d.firstMs)}`, ms(d.ms));
		case "model.request": return parts(d.provider, d.model, d.error ?? d.status, d.usage && `${num(output(d.usage))} out`, speed, ms(d.ms));
		case "request": return parts(d.provider, d.path, d.error ?? d.status, ms(d.ms));
		case "tool.start":
		case "permission.start": return d.call?.name;
		case "tool.end": return parts(d.call?.name, d.status, d.error, ms(d.ms));
		case "permission.end": return parts(d.call?.name, d.decision, d.error);
		case "check": return parts(`${d.kind} ${d.target}`, `${d.verdict} (${d.decided})`, d.watched && "watching", ms(d.ms), d.reason);
		case "card": return parts(`${d.kind} ${d.tool}`, d.state, d.reason);
		default: return clip(JSON.stringify(d));
	}
}
function tone(e) {
	const d = e.data ?? {};
	if (d.error || d.outcome === "failed" || typeof d.status === "number" && d.status >= 400 || d.status === "failure") return "error";
	if ([
		"block",
		"withheld",
		"held",
		"denied"
	].includes(d.verdict) || d.state === "denied") return "error";
	if (["asked", "dropped"].includes(d.verdict) || d.state === "open" || d.outcome === "cancelled" || d.cancelled || d.finishReason === "length") return "warn";
	return "";
}
const colors = {
	error: {
		background: "color-mix(in oklab, var(--destructive) 10%, transparent)",
		color: "var(--destructive)"
	},
	warn: { background: "color-mix(in oklab, #f59e0b 12%, transparent)" }
};
const median = (list, p = .5) => {
	if (!list.length) return null;
	const sorted = [...list].sort((a, b) => a - b);
	return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
};
function stats(events, nameOf) {
	const now = Date.now();
	const rows = /* @__PURE__ */ new Map();
	for (const e of events) {
		const kind = isModel(e) ? "model calls" : e.type === "check" ? "checks" : null;
		if (!kind) continue;
		const what = [e.bot && kind === "model calls" ? nameOf(e.bot) : "", kind === "model calls" ? e.data?.model ?? "" : ""].filter(Boolean).join(" · ");
		const key = `${e.source} ${kind} ${what}`;
		const row = rows.get(key) ?? rows.set(key, {
			key,
			source: e.source,
			kind,
			what,
			count: 0,
			server: [],
			wall: [],
			first: [],
			ms: [],
			minute: 0,
			tokens: 0,
			last: null
		}).get(key);
		const d = e.data ?? {};
		row.count++;
		if (typeof d.ms === "number") row.ms.push(d.ms);
		if (typeof d.firstMs === "number") row.first.push(d.firstMs);
		if (d.speed?.server != null) row.server.push(d.speed.server);
		if (d.speed?.wall != null) row.wall.push(d.speed.wall);
		if (d.speed?.server != null || d.speed?.wall != null) row.last = d.speed.server ?? d.speed.wall;
		if (now - e.at <= 6e4) {
			row.minute++;
			row.tokens += output(d.usage) ?? 0;
		}
	}
	return [...rows.values()].sort((a, b) => bySource(a.source, b.source) || a.kind.localeCompare(b.kind) || a.what.localeCompare(b.what));
}
function Stats({ rows, narrow }) {
	if (!rows.length) return null;
	const per = (row) => `${num(row.minute)} ${row.kind === "checks" ? row.minute === 1 ? "check" : "checks" : row.minute === 1 ? "call" : "calls"}${row.tokens ? `, ${num(row.tokens)} tokens out` : ""} in the last minute`;
	if (narrow) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
		style: {
			border: "1px solid var(--border)",
			borderRadius: 8,
			fontSize: 12,
			fontVariantNumeric: "tabular-nums"
		},
		children: rows.map((row, i) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
			style: {
				padding: "6px 10px",
				...i ? { borderTop: "1px solid var(--border)" } : {}
			},
			children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					style: { fontFamily: "var(--font-mono, monospace)" },
					children: row.source
				}),
				" ",
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					style: { color: "var(--muted-foreground)" },
					children: row.kind
				}),
				row.what && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [" · ", row.what] })
			] }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				style: { color: "var(--muted-foreground)" },
				children: [
					row.server.length && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						style: { color: "var(--foreground)" },
						title: "Output tokens a second, from the reply's time_info: the provider's server's own timing.",
						children: [
							num(median(row.server)),
							" tok/s server (last ",
							num(row.server.at(-1)),
							")"
						]
					}, "s"),
					row.wall.length && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [num(median(row.wall)), " tok/s wall"] }, "w"),
					row.first.length && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: ["first ", ms(median(row.first))] }, "f"),
					row.ms.length && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [
						ms(median(row.ms)),
						" p50, ",
						ms(median(row.ms, .95)),
						" p95"
					] }, "t"),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [num(row.count), " in all"] }, "c"),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: per(row) }, "m")
				].filter(Boolean).flatMap((part, j) => j ? [" · ", part] : [part])
			})]
		}, row.key))
	});
	const cell = {
		padding: "4px 10px",
		whiteSpace: "nowrap",
		textAlign: "right"
	};
	const head = {
		...cell,
		fontWeight: 500,
		color: "var(--muted-foreground)"
	};
	return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
		style: {
			overflowX: "auto",
			border: "1px solid var(--border)",
			borderRadius: 8
		},
		children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("table", {
			style: {
				borderCollapse: "collapse",
				width: "100%",
				fontSize: 12,
				fontVariantNumeric: "tabular-nums"
			},
			children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("thead", { children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("tr", { children: [
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("th", {
					style: {
						...head,
						textAlign: "left"
					},
					children: "Source"
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("th", {
					style: head,
					children: "Count"
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("th", {
					style: head,
					title: "Output tokens a second, from the reply's time_info: the provider's server's own timing. Cerebras sends it.",
					children: "tok/s server (p50 · last)"
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("th", {
					style: head,
					title: "Output tokens a second as fxbot saw them arrive, from the first output to the end.",
					children: "tok/s wall (p50)"
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("th", {
					style: head,
					children: "First output (p50)"
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("th", {
					style: head,
					children: "Time (p50 · p95)"
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("th", {
					style: head,
					children: "Last minute"
				})
			] }) }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("tbody", { children: rows.map((row) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("tr", {
				style: { borderTop: "1px solid var(--border)" },
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("td", {
						style: {
							...cell,
							textAlign: "left"
						},
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								style: { fontFamily: "var(--font-mono, monospace)" },
								children: row.source
							}),
							" ",
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								style: { color: "var(--muted-foreground)" },
								children: row.kind
							}),
							row.what && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [" · ", row.what] })
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("td", {
						style: cell,
						children: num(row.count)
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("td", {
						style: cell,
						children: row.server.length ? `${num(median(row.server))} · ${num(row.server.at(-1))}` : "–"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("td", {
						style: cell,
						children: row.wall.length ? num(median(row.wall)) : "–"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("td", {
						style: cell,
						children: row.first.length ? ms(median(row.first)) : "–"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("td", {
						style: cell,
						children: row.ms.length ? `${ms(median(row.ms))} · ${ms(median(row.ms, .95))}` : "–"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("td", {
						style: cell,
						children: [
							num(row.minute),
							" ",
							row.kind === "checks" ? row.minute === 1 ? "check" : "checks" : row.minute === 1 ? "call" : "calls",
							row.tokens ? `, ${num(row.tokens)} tokens out` : ""
						]
					})
				]
			}, row.key)) })]
		})
	});
}
function Sources({ seen, hidden, setHidden }) {
	const { Button, Checkbox, Popover, PopoverTrigger, PopoverContent } = _fxbot_app.ui;
	const on = seen.filter((s) => !hidden.includes(s));
	const label = !seen.length ? "Sources" : on.length === seen.length ? "All sources" : on.length === 1 ? on[0] : `${on.length} of ${seen.length} sources`;
	const flip = (source) => setHidden(hidden.includes(source) ? hidden.filter((s) => s !== source) : [...hidden, source]);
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
			width: 260,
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
				onClick: () => setHidden([]),
				children: "All"
			}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Button, {
				size: "sm",
				variant: "ghost",
				onClick: () => setHidden(seen),
				children: "None"
			})]
		}), seen.length ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
			style: {
				display: "grid",
				gap: 2,
				maxHeight: 320,
				overflowY: "auto"
			},
			children: seen.map((source) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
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
						checked: !hidden.includes(source),
						onCheckedChange: () => flip(source)
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						style: { fontFamily: "var(--font-mono, monospace)" },
						children: source
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: (event) => (event.preventDefault(), setHidden(seen.filter((s) => s !== source))),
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
			}, source))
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
const column = {
	flexShrink: 0,
	overflow: "hidden",
	textOverflow: "ellipsis",
	whiteSpace: "nowrap"
};
function Row({ event, bot, open, toggle, narrow }) {
	const line = summary(event) ?? "";
	if (narrow) return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
		style: {
			borderBottom: "1px solid var(--border)",
			...colors[tone(event)] ?? {}
		},
		children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
			type: "button",
			onClick: toggle,
			style: {
				display: "grid",
				gap: 1,
				width: "100%",
				textAlign: "left",
				padding: "4px 8px",
				background: "none",
				border: 0,
				cursor: "pointer",
				color: "inherit",
				font: "inherit"
			},
			children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				style: {
					display: "flex",
					gap: 8,
					minWidth: 0
				},
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						style: {
							color: "var(--muted-foreground)",
							flexShrink: 0
						},
						children: time(event.at)
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						style: { flexShrink: 0 },
						children: event.type
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						style: {
							...column,
							flexShrink: 1,
							color: "var(--muted-foreground)"
						},
						children: [event.source, bot ? ` · ${bot}` : ""]
					})
				]
			}), line && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				style: {
					minWidth: 0,
					overflow: "hidden",
					textOverflow: "ellipsis",
					whiteSpace: open ? "pre-wrap" : "nowrap",
					wordBreak: "break-word"
				},
				children: line
			})]
		}), open && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", {
			style: {
				margin: 0,
				padding: "4px 8px 10px 8px",
				whiteSpace: "pre-wrap",
				wordBreak: "break-word",
				fontSize: 11,
				color: "var(--muted-foreground)"
			},
			children: JSON.stringify(event, null, 2)
		})]
	});
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
		style: {
			borderBottom: "1px solid var(--border)",
			...colors[tone(event)] ?? {}
		},
		children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
			type: "button",
			onClick: toggle,
			style: {
				display: "flex",
				gap: 10,
				width: "100%",
				textAlign: "left",
				padding: "3px 8px",
				background: "none",
				border: 0,
				cursor: "pointer",
				color: "inherit",
				font: "inherit",
				alignItems: "baseline"
			},
			children: [
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					style: {
						color: "var(--muted-foreground)",
						flexShrink: 0
					},
					children: time(event.at)
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					style: {
						...column,
						width: 128,
						color: "var(--muted-foreground)"
					},
					children: event.source
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					style: {
						...column,
						width: 144
					},
					children: event.type
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					style: {
						...column,
						width: 88,
						color: "var(--muted-foreground)"
					},
					children: bot ?? ""
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					style: {
						minWidth: 0,
						overflow: "hidden",
						textOverflow: "ellipsis",
						whiteSpace: open ? "pre-wrap" : "nowrap",
						wordBreak: "break-word"
					},
					children: line
				})
			]
		}), open && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", {
			style: {
				margin: 0,
				padding: "6px 8px 10px 8px",
				whiteSpace: "pre-wrap",
				wordBreak: "break-word",
				fontSize: 11,
				color: "var(--muted-foreground)"
			},
			children: JSON.stringify(event, null, 2)
		})]
	});
}
function ConsoleScreen() {
	const { Button, Header, Input } = _fxbot_app.ui;
	const bots = (0, _fxbot_app.useBots)() ?? [];
	const [events, setEvents] = (0, react.useState)([]);
	const [error, setError] = (0, react.useState)("");
	const [paused, setPaused] = (0, react.useState)(false);
	const [text, setText] = (0, react.useState)("");
	const [opened, setOpened] = (0, react.useState)(() => /* @__PURE__ */ new Set());
	const [hidden, setHiddenState] = (0, react.useState)(() => {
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
	const at = (0, react.useRef)({
		run: null,
		last: 0,
		floor: 0
	});
	const list = (0, react.useRef)(null);
	const stuck = (0, react.useRef)(true);
	const frame = (0, react.useRef)(null);
	const [narrow, setNarrow] = (0, react.useState)(false);
	(0, react.useEffect)(() => {
		const watch = new ResizeObserver(([entry]) => setNarrow(entry.contentRect.width < 720));
		watch.observe(frame.current);
		return () => watch.disconnect();
	}, []);
	(0, react.useEffect)(() => {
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
				setEvents((had) => (fresh ? add : [...had, ...add]).slice(-5e3));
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
	const seen = (0, react.useMemo)(() => [...new Set(events.map((e) => e.source))].sort(bySource), [events]);
	const chosen = (0, react.useMemo)(() => events.filter((e) => !hidden.includes(e.source)), [events, hidden]);
	const needle = text.trim().toLowerCase();
	const shown = (0, react.useMemo)(() => (needle ? chosen.filter((e) => `${e.source} ${e.type} ${bots.find((b) => b.id === e.bot)?.name ?? ""} ${JSON.stringify(e.data)}`.toLowerCase().includes(needle)) : chosen).slice(-1e3), [
		chosen,
		needle,
		bots
	]);
	const rows = (0, react.useMemo)(() => stats(chosen, (id) => bots.find((b) => b.id === id)?.name ?? "a bot"), [chosen, bots]);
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
		setEvents([]);
		setOpened(/* @__PURE__ */ new Set());
	};
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
		ref: frame,
		style: {
			display: "flex",
			flexDirection: "column",
			height: "100%",
			minHeight: 0
		},
		children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)(Header, {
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
		}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
			style: {
				display: "flex",
				flexDirection: "column",
				gap: 10,
				flex: 1,
				minHeight: 0,
				padding: "0 12px 12px"
			},
			children: [
				/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					style: {
						display: "flex",
						gap: 8,
						alignItems: "center",
						flexWrap: "wrap"
					},
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Sources, {
							seen,
							hidden,
							setHidden
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Input, {
							value: text,
							onChange: (e) => setText(e.target.value),
							placeholder: "Filter",
							style: {
								maxWidth: 280,
								height: 32
							}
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
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Stats, {
					rows,
					narrow
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					ref: list,
					role: "log",
					"aria-label": "Events",
					onScroll: scrolled,
					style: {
						flex: 1,
						minHeight: 0,
						overflowY: "auto",
						border: "1px solid var(--border)",
						borderRadius: 8,
						fontFamily: "var(--font-mono, ui-monospace, monospace)",
						fontSize: 12
					},
					children: shown.length ? shown.map((event) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Row, {
						event,
						bot: bots.find((b) => b.id === event.bot)?.name,
						open: opened.has(event.id),
						toggle: () => toggle(event.id),
						narrow
					}, event.id)) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						style: {
							padding: 12,
							color: "var(--muted-foreground)",
							fontFamily: "inherit"
						},
						children: events.length ? "No events match." : "Waiting for events. Chat with a bot, and its turns, model calls, and tools show here."
					})
				})
			]
		})]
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
