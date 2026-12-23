// SPDX-License-Identifier: MPL-2.0
// Model v1: states are named numbers. Compile expressions into arithmetic closures only.
function formula(source, names) {
  if (typeof source !== "string" || !source.trim() || source.length > 150)
    throw Error("Use a formula of 1–150 characters.");
  const tokens = source.match(/[A-Za-z_][A-Za-z_0-9]*|(?:\d*\.)?\d+|<=|>=|==|!=|\S/g);
  let pos = 0;
  const ops = {
    "+": (a, b) => a + b,
    "-": (a, b) => a - b,
    "*": (a, b) => a * b,
    "/": (a, b) => a / b,
    "<": (a, b) => +(a < b),
    ">": (a, b) => +(a > b),
    "<=": (a, b) => +(a <= b),
    ">=": (a, b) => +(a >= b),
    "==": (a, b) => +(a === b),
    "!=": (a, b) => +(a !== b),
  };
  function expect(t) {
    if (tokens[pos++] !== t) throw Error("Expected " + t);
  }
  function atom() {
    const token = tokens[pos++];
    if (token === "(") {
      const inner = expr();
      expect(")");
      return inner;
    }
    if (token === "-") {
      const inner = atom();
      return (s) => -inner(s);
    }
    if (/^([0-9]|\.)/.test(token) && Number.isFinite(+token)) return () => +token;
    if (["min", "max", "uniform", "if"].includes(token)) {
      expect("(");
      const a = expr();
      expect(",");
      const b = expr();
      if (token === "if") {
        expect(",");
        const c = expr();
        expect(")");
        return (s) => (a(s) ? b(s) : c(s));
      }
      expect(")");
      if (token === "uniform")
        return (s) => {
          const low = a(s),
            high = b(s);
          return low + s.random() * (high - low);
        };
      return (s) => Math[token](a(s), b(s));
    }
    if (!names.has(token) && token !== "tick")
      throw Error("Unknown variable: " + (token ?? "missing value"));
    return (s) => s[token];
  }
  function expr(level = 0) {
    if (level === 3) return atom();
    const symbols = [
      ["<", ">", "<=", ">=", "==", "!="],
      ["+", "-"],
      ["*", "/"],
    ][level];
    let out = expr(level + 1);
    while (symbols.includes(tokens[pos])) {
      const a = out,
        op = ops[tokens[pos++]],
        b = expr(level + 1);
      out = (s) => {
        const n = op(a(s), b(s));
        if (!Number.isFinite(n)) throw Error("Non-finite result in " + source);
        return n;
      };
    }
    return out;
  }
  const fn = expr();
  if (pos !== tokens.length) throw Error("Unexpected token: " + tokens[pos]);
  return fn;
}
function compile(m) {
  const integer = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
  if (
    m.version !== 1 ||
    typeof m.name !== "string" ||
    !m.name.trim() ||
    m.name.length > 64 ||
    !integer(m.steps, 1, 500) ||
    !integer(m.runs, 1, 1000) ||
    !integer(m.seed, 0, 4294967295) ||
    !Array.isArray(m.states) ||
    !Array.isArray(m.rules) ||
    !integer(m.states.length, 1, 20) ||
    m.rules.length > 40 ||
    !["steps", "seconds", "minutes", "hours", "days", "months"].includes(m.unit)
  )
    throw Error("Use a name, 1–20 states, up to 40 rules, 1–500 steps, 1–1,000 runs and a valid seed.");
  if (m.steps * m.runs * (m.rules.length + m.states.length) > 2000000)
    throw Error("Reduce runs or steps to stay below two million block updates.");
  if (
    m.states.some((pair) => !Array.isArray(pair) || pair.length !== 2) ||
    m.rules.some((r) => !Array.isArray(r) || r.length !== (["event", "move"].includes(r[0]) ? 4 : 3))
  )
    throw Error("Malformed state or rule.");
  const names = new Set();
  for (const [id, v] of m.states) {
    if (
      typeof id !== "string" ||
      !/^[a-zA-Z][a-zA-Z_0-9]{0,23}$/.test(id) ||
      ["tick", "min", "max", "random", "if", "uniform"].includes(id) ||
      names.has(id) ||
      !Number.isFinite(v)
    )
      throw Error(
        "Check state " + id + ". Use unique short identifiers without spaces and numeric values.",
      );
    names.add(id);
  }
  if (!names.has(m.metric)) throw Error("Select an output state.");
  const rules = m.rules.map(([kind, id, expression, param], index) => {
    try {
      if (!names.has(id) || !["add", "set", "move", "event"].includes(kind))
        throw Error("Choose a valid target.");
      if (kind === "move" && (!names.has(param) || param === id))
        throw Error("Choose a different destination.");
      if (kind === "event" && !integer(param, 1, m.steps))
        throw Error("Choose an event step within the horizon.");
      const calculate = formula(expression, names);
      return (s) => {
        if (kind === "event" && param !== s.tick) return;
        const value = calculate(s);
        if (kind === "move") {
          const amount = Math.max(0, Math.min(value, s[id]));
          s[id] -= amount;
          s[param] += amount;
        } else if (kind === "set") s[id] = value;
        else s[id] += value;
        if (!Number.isFinite(s[id]) || (kind === "move" && !Number.isFinite(s[param])))
          throw Error("Overflow at step " + s.tick);
      };
    } catch (e) {
      throw Error("Block " + (index + 1) + " · " + e.message);
    }
  });
  return rules;
}
function execute(m, { capture = false } = {}) {
  if (capture && m.runs !== 1) throw Error("Capture needs one run.");
  const history = [];
  const rules = compile(m);
  const samples = Array.from({ length: m.steps + 1 }, () => []);
  const ends = Object.create(null);
  let seed = m.seed;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  for (let n = 0; n < m.runs; n++) {
    const s = Object.fromEntries(m.states);
    s.random = random;
    samples[0].push(s[m.metric]);
    if (capture) history.push(Object.fromEntries(m.states));
    for (s.tick = 1; s.tick <= m.steps; s.tick++) {
      for (const step of rules) step(s);
      samples[s.tick].push(s[m.metric]);
      if (capture) history.push(Object.fromEntries(m.states.map(([id]) => [id, s[id]])));
    }
    for (const [id] of m.states) ends[id] = (ends[id] ?? 0) + s[id] / m.runs;
  }
  const path = samples.map((row) => {
    row.sort((a, b) => a - b);
    const at = (q) => row[Math.ceil(q * m.runs) - 1];
    return { mean: row.reduce((sum, x) => sum + x / m.runs, 0), low: at(0.1), high: at(0.9) };
  });
  if (!Object.values(ends).every(Number.isFinite) || !path.every((p) => Number.isFinite(p.mean)))
    throw Error("Reduce input magnitudes.");
  return { config: structuredClone(m), path, ends, ...(capture ? { history } : {}) };
}
// A connected world compiles into the same numeric operations as the advanced editor.
// Edges have stable priority within each stage. Earlier links claim inventory first.
function worldModel(w) {
  const validText = (x) => typeof x === "string" && x.trim() && x.length <= 32;
  const amount = (x) => Number.isInteger(x) && x >= 0 && x <= 1000000;
  if (
    w.version !== "world-1" ||
    !["days", "hours", "minutes", "months"].includes(w.unit) ||
    !validText(w.name) ||
    !validText(w.item) ||
    !Array.isArray(w.nodes) ||
    !Array.isArray(w.links) ||
    w.nodes.length < 3 ||
    w.nodes.length > 12 ||
    w.links.length > 24
  )
    throw Error("Use 3–12 locations, up to 24 links and short labels.");
  const nodes = new Map();
  const states = [],
    rules = [];
  const labels = new Set();
  const groups = ["input", "hub", "output"];
  for (const { id, label, role, stock, rate } of w.nodes) {
    if (
      typeof id !== "string" ||
      !/^n[0-9]{1,4}$/.test(id) ||
      nodes.has(id) ||
      !validText(label) ||
      labels.has(label) ||
      !groups.includes(role) ||
      !amount(stock) ||
      !amount(rate) ||
      (role !== "input" && rate !== 0) ||
      (role === "output" && stock !== 0)
    )
      throw Error("Check the location names, starting amounts and rates.");
    nodes.set(id, role);
    labels.add(label);
    states.push([id, stock]);
    if (role === "input") rules.push(["add", id, String(rate)]);
  }
  if (!groups.every((role) => w.nodes.some((n) => n.role === role)))
    throw Error("Keep a source, a middle step and a destination.");
  const seen = new Set();
  for (const stage of [0, 1]) {
    for (const { from, to, limit, stop, length } of w.links) {
      if (
        !nodes.has(from) ||
        !nodes.has(to) ||
        groups.indexOf(nodes.get(from)) + 1 !== groups.indexOf(nodes.get(to))
      )
        throw Error("Link a source to a middle step or a middle step to a destination.");
      if (nodes.get(from) !== groups[stage]) continue;
      const key = from + ":" + to;
      if (
        seen.has(key) ||
        !amount(limit) ||
        !amount(stop) ||
        !amount(length) ||
        (length > 0 && (stop < 1 || stop > w.steps || length > w.steps))
      )
        throw Error("Check for a duplicate link or invalid pause.");
      seen.add(key);
      const capacity = length
        ? `if(tick < ${stop}, ${limit}, if(tick < ${stop + length}, 0, ${limit}))`
        : String(limit);
      rules.push(["move", from, capacity, to]);
    }
  }
  const delivered = w.nodes
    .filter((n) => n.role === "output")
    .map((n) => n.id)
    .join(" + ");
  states.push(["delivered", 0]);
  rules.push(["set", "delivered", delivered]);
  const result = {
    version: 1,
    name: w.name,
    steps: w.steps,
    unit: w.unit,
    seed: 42,
    runs: 1,
    metric: "delivered",
    states,
    rules,
  };
  compile(result);
  return result;
}
export { compile, execute };
export { worldModel };
