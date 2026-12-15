let react = require("react");
let _fxbot_app = require("@fxbot/app");
let react_jsx_runtime = require("react/jsx-runtime");
// fxbot/page.jsx
const call = async (path, method = "GET", body) => {
	const res = await (0, _fxbot_app.api)(path, {
		method,
		headers: body ? { "content-type": "application/json" } : void 0,
		body: body ? JSON.stringify(body) : void 0
	});
	const json = await res.json().catch(() => null);
	if (!res.ok) throw new Error(json?.error ?? `${res.status}`);
	return json;
};
const when = (at) => new Date(at).toLocaleString(void 0, {
	month: "short",
	day: "numeric",
	hour: "numeric",
	minute: "2-digit"
});
const heading = "font-medium";
const ladder = [
	"none",
	"low",
	"medium",
	"high"
];
function Model() {
	const [picked, setPicked] = (0, react.useState)(null);
	const [providers, setProviders] = (0, react.useState)([]);
	const [error, setError] = (0, react.useState)("");
	const [saved, setSaved] = (0, react.useState)(false);
	const [levels, setLevels] = (0, react.useState)(null);
	(0, react.useEffect)(() => {
		call("model").then(setPicked, (e) => setError(e.message));
		call("thinking").then(setLevels, (e) => setError(e.message));
		_fxbot_app.client.providers.list().then((list) => setProviders(list.filter((p) => p.chat !== false)), () => {});
	}, []);
	if (!picked) return error ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
		className: "text-sm text-destructive",
		children: error
	}) : null;
	const save = (next) => {
		setPicked(next);
		setSaved(false);
		setError("");
		if (!next.provider || next.model) call("model", "PUT", next).then(() => setSaved(true), (e) => setError(e.message));
	};
	const think = (next) => {
		setLevels(next);
		setSaved(false);
		setError("");
		call("thinking", "PUT", next).then(() => setSaved(true), (e) => setError(e.message));
	};
	const gone = picked.provider && providers.length > 0 && !providers.some((p) => p.id === picked.provider);
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
		className: "grid gap-2 text-sm",
		"aria-label": "Guard's model",
		children: [
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
				className: heading,
				children: "Model"
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "text-muted-foreground",
				children: "The model that checks, for every bot. A fast one keeps a turn quick: each risky call waits for it."
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsxs)(_fxbot_app.ui.NativeSelect, {
				"aria-label": "Guard's provider",
				className: "w-full",
				value: gone ? "" : picked.provider,
				onChange: (e) => save({
					provider: e.target.value,
					model: ""
				}),
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_fxbot_app.ui.NativeSelectOption, {
					value: "",
					children: "Each bot's own model"
				}), providers.map((p) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_fxbot_app.ui.NativeSelectOption, {
					value: p.id,
					children: p.name
				}, p.id))]
			}),
			picked.provider && !gone && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_fxbot_app.ui.ModelField, {
				id: "guard-model",
				provider: picked.provider,
				value: picked.model,
				onChange: (model) => save({
					...picked,
					model
				}),
				placeholder: "Pick a model"
			}),
			_fxbot_app.ui.ThinkingField && levels && !gone && (!picked.provider || picked.model) && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_fxbot_app.ui.ThinkingField, {
					label: "Thinking, first look",
					provider: picked.provider,
					model: picked.model,
					value: levels.first,
					onChange: (first) => think({
						...levels,
						first
					}),
					levels: ladder
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_fxbot_app.ui.ThinkingField, {
					label: "Thinking, a flag's second look",
					provider: picked.provider,
					model: picked.model,
					value: levels.second,
					onChange: (second) => think({
						...levels,
						second
					}),
					levels: ladder
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					className: "text-muted-foreground",
					children: "How hard the model thinks before it answers. Every check takes a first look, and each risky call waits for it, so a low level keeps turns quick. A flag gets a second look, which must agree. Higher is slower, and costs more."
				})
			] }),
			saved && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "text-muted-foreground",
				children: "Saved. The next check uses this."
			}),
			picked.provider && !gone && !picked.model && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "text-muted-foreground",
				children: "Pick a model to save this."
			}),
			gone && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "text-destructive",
				children: "That provider is gone, so checks fail and ask you. Pick another."
			}),
			error && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "text-destructive",
				children: error
			})
		]
	});
}
const switches = [
	[
		"messages",
		"Messages from others",
		"What people other than you say in a chat app, before a bot reads it."
	],
	[
		"calls",
		"Tool calls",
		"Each risky call, before it runs."
	],
	[
		"results",
		"Tool results",
		"What each call brings back, before a bot reads it, for text that tries to give it instructions."
	]
];
function Checks() {
	const [on, setOn] = (0, react.useState)(null);
	const [error, setError] = (0, react.useState)("");
	(0, react.useEffect)(() => void call("switches").then(setOn, (e) => setError(e.message)), []);
	if (!on) return null;
	const flip = (name, value) => {
		setOn({
			...on,
			[name]: value
		});
		setError("");
		call("switches", "PUT", { [name]: value }).then(setOn, (e) => (setError(e.message), setOn(on)));
	};
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
		className: "grid gap-2 text-sm",
		"aria-label": "Checks",
		children: [
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
				className: heading,
				children: "Checks"
			}),
			on.watch && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "text-muted-foreground",
				children: "Watch is on: Guard only writes down what it would do."
			}),
			switches.map(([name, label, about]) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
				className: "flex items-start justify-between gap-3 rounded-md border px-3 py-2",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
					className: "grid gap-0.5",
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: label }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: "text-xs text-muted-foreground",
						children: about
					})]
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_fxbot_app.ui.Switch, {
					"aria-label": label,
					checked: on[name],
					onCheckedChange: (value) => flip(name, value)
				})]
			}, name)),
			error && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "text-destructive",
				children: error
			})
		]
	});
}
function Policy() {
	const [policy, setPolicy] = (0, react.useState)(null);
	const [text, setText] = (0, react.useState)("");
	const [error, setError] = (0, react.useState)("");
	const [saved, setSaved] = (0, react.useState)(false);
	(0, react.useEffect)(() => void call("policy").then((p) => (setPolicy(p), setText(p.text)), (e) => setError(e.message)), []);
	if (!policy) return null;
	const save = (next) => {
		setError("");
		setSaved(false);
		call("policy", "PUT", { text: next }).then((p) => (setPolicy(p), setText(p.text), setSaved(true)), (e) => setError(e.message));
	};
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
		className: "grid gap-2 text-sm",
		"aria-label": "Policy",
		children: [
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
				className: heading,
				children: "Policy"
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "text-muted-foreground",
				children: "What Guard checks against, in plain words. Guard's model reads it before each check."
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_fxbot_app.ui.Textarea, {
				"aria-label": "Guard's policy",
				className: "font-mono text-xs",
				rows: 14,
				value: text,
				maxLength: 16e3,
				onChange: (e) => (setText(e.target.value), setSaved(false))
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap gap-2",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_fxbot_app.ui.Button, {
					type: "button",
					size: "sm",
					disabled: text === policy.text,
					onClick: () => save(text),
					children: "Save"
				}), policy.own && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_fxbot_app.ui.Button, {
					type: "button",
					size: "sm",
					variant: "ghost",
					onClick: () => save(""),
					children: "Back to the default"
				})]
			}),
			saved && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "text-muted-foreground",
				children: "Saved. The next check uses it."
			}),
			error && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "text-destructive",
				children: error
			})
		]
	});
}
const verdicts = {
	held: "Held",
	quiet: "Left alone",
	asked: "Asked you",
	blocked: "Blocked",
	warned: "Warned the bot",
	withheld: "Withheld",
	dropped: "Dropped a flag",
	unchecked: "Couldn't check"
};
const deciders = {
	floor: "a private address",
	taint: "an injection earlier in the turn",
	cap: "the call limit",
	blocks: "3 blocks",
	strikes: "strikes",
	model: "the model",
	limit: "the provider's rate limit",
	failed: "a failed check"
};
function Recent() {
	const bots = (0, _fxbot_app.useBots)() ?? [];
	const [rows, setRows] = (0, react.useState)(null);
	const [error, setError] = (0, react.useState)("");
	(0, react.useEffect)(() => void call("checks").then(setRows, (e) => setError(e.message)), []);
	if (!rows) return error ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
		className: "text-sm text-destructive",
		children: error
	}) : null;
	const name = (id) => bots.find((b) => b.id === id)?.name ?? "A bot";
	const open = (row) => (0, _fxbot_app.go)(row.session ? `/profiles/${row.bot}/sessions/${row.session}` : `/profiles/${row.bot}`);
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
		className: "grid gap-2 text-sm",
		"aria-label": "Recent checks",
		children: [
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
				className: heading,
				children: "Recent"
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "text-muted-foreground",
				children: "The last 50 checks that weren't allowed, newest first."
			}),
			!rows.length && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "text-muted-foreground",
				children: "None yet."
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
				className: "grid gap-2",
				children: rows.map((row) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
					type: "button",
					className: "grid w-full gap-1 rounded-md border px-3 py-2 text-left hover:bg-accent",
					onClick: () => open(row),
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: "flex flex-wrap items-center gap-x-2 gap-y-1",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "font-medium",
								children: verdicts[row.verdict] ?? row.verdict
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: "text-muted-foreground",
								children: [
									name(row.bot),
									" · ",
									row.kind === "message" ? row.target : row.kind === "result" ? `what ${row.target} brought back` : row.target,
									" · ",
									when(row.at),
									row.watched ? " · watched" : "",
									row.ms ? ` · ${row.ms} ms` : ""
								]
							})]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: "text-xs text-muted-foreground",
							children: [
								"By ",
								deciders[row.decided] ?? row.decided,
								row.reason ? `: ${row.reason}` : "."
							]
						}),
						row.quote && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "rounded-md bg-muted px-2 py-1 font-mono text-xs whitespace-pre-wrap",
							style: { overflowWrap: "anywhere" },
							children: row.quote
						})
					]
				}) }, row.id))
			})
		]
	});
}
function Quiet() {
	const [rows, setRows] = (0, react.useState)(null);
	const [error, setError] = (0, react.useState)("");
	const read = () => call("quiet").then(setRows, (e) => setError(e.message));
	(0, react.useEffect)(() => void read(), []);
	if (!rows) return null;
	const clear = (person) => void call(`quiet/${encodeURIComponent(person)}`, "DELETE").then(read, (e) => setError(e.message));
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
		className: "grid gap-2 text-sm",
		"aria-label": "Quiet",
		children: [
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
				className: heading,
				children: "Quiet"
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "text-muted-foreground",
				children: "People in chat apps whose messages Guard leaves, after too many it held."
			}),
			!rows.length && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "text-muted-foreground",
				children: "No one."
			}),
			rows.map((row) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "flex items-center justify-between gap-3 rounded-md border px-3 py-2",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
					className: "grid gap-0.5",
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: "font-mono text-xs",
						children: row.person
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						className: "text-xs text-muted-foreground",
						children: ["Until ", when(row.quiet_until)]
					})]
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_fxbot_app.ui.Button, {
					type: "button",
					size: "sm",
					variant: "outline",
					onClick: () => clear(row.person),
					children: "Clear"
				})]
			}, row.person)),
			error && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "text-destructive",
				children: error
			})
		]
	});
}
function Tab() {
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
		className: "grid gap-6",
		children: [
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Model, {}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Checks, {}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Policy, {}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Recent, {}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Quiet, {})
		]
	});
}
function setup(app) {
	app.settings(Tab);
}
module.exports = setup;
