var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// node_modules/.pnpm/@marianmeres+vanilla@1.10.1/node_modules/@marianmeres/vanilla/dist/vanilla.js
var __rewriteRelativeImportExtension = function(path, preserveJsx) {
  if (typeof path === "string" && /^\.\.?\//.test(path)) {
    return path.replace(/\.(tsx)$|((?:\.d)?)((?:\.[^./]+?)?)\.([cm]?)ts$/i, function(m, tsx, d, ext, cm) {
      return tsx ? preserveJsx ? ".jsx" : ".js" : d && (!ext || !cm) ? m : d + ext + "." + cm.toLowerCase() + "js";
    });
  }
  return path;
};
var MAX_UPDATE_DEPTH = 1e3;
var Scheduler = /* @__PURE__ */ (() => {
  const queues = {
    microtask: {
      map: /* @__PURE__ */ new Map(),
      scheduled: false,
      arm: (cb) => queueMicrotask(cb)
    },
    raf: {
      map: /* @__PURE__ */ new Map(),
      scheduled: false,
      arm: (cb) => requestAnimationFrame(cb)
    }
  };
  let flushing = false;
  let chainDepth = 0;
  function flush(kind) {
    const q = queues[kind];
    const entries = q.map;
    q.map = /* @__PURE__ */ new Map();
    q.scheduled = false;
    flushing = true;
    try {
      entries.forEach((read, fn) => fn(read()));
    } finally {
      flushing = false;
    }
  }
  function enqueue(fn, kind, read) {
    const q = queues[kind] ?? queues.microtask;
    const arming = !q.scheduled;
    if (arming) {
      if (flushing) {
        if (++chainDepth > MAX_UPDATE_DEPTH) {
          chainDepth = 0;
          throw new Error(`vanilla: maximum update depth exceeded (${MAX_UPDATE_DEPTH}) \u2014 likely a feedback loop where an effect's set() retriggers itself (a writes b, b writes a, \u2026). Check your reactTo/computed wiring, or make the loop converge so the equality guard can stop it.`);
        }
      } else {
        chainDepth = 0;
      }
    }
    q.map.set(fn, read);
    if (arming) {
      q.scheduled = true;
      q.arm(() => flush(kind));
    }
  }
  return { enqueue };
})();
var computing = 0;
function withinCompute(calc) {
  computing++;
  try {
    return calc();
  } finally {
    computing--;
  }
}
function observable(value) {
  const subs = /* @__PURE__ */ new Map();
  function notify() {
    subs.forEach((kind, fn) => Scheduler.enqueue(fn, kind, () => value));
  }
  const self = {
    get: () => value,
    set(v) {
      if (computing > 0) {
        throw new Error("vanilla: cannot set() an observable from inside a computed's calc \u2014 calc must be a pure derivation of its sources (no writes / side effects). Move the write into a reactTo(...) effect.");
      }
      if (v === value)
        return;
      value = v;
      notify();
    },
    update(fn) {
      self.set(fn(value));
    },
    subscribe(fn, { immediate = true, scheduler = "microtask" } = {}) {
      subs.set(fn, scheduler);
      if (immediate)
        fn(value);
      return () => {
        subs.delete(fn);
      };
    }
  };
  return self;
}
function reactTo(sources, fn, { immediate = true, scheduler = "microtask" } = {}) {
  const unsubs = sources.map((o) => o.subscribe(fn, { immediate: false, scheduler }));
  if (immediate)
    fn();
  return () => unsubs.forEach((u) => u());
}
function computed(sources, calc, { scheduler = "microtask" } = {}) {
  const out = observable(withinCompute(calc));
  reactTo(sources, () => out.set(withinCompute(calc)), { immediate: false, scheduler });
  return {
    get: out.get,
    subscribe: out.subscribe
  };
}
function fromTemplate(id) {
  const tpl = document.getElementById(id);
  if (!tpl)
    throw new Error(`Template not found: #${id}`);
  const first = tpl.content.firstElementChild;
  if (!first)
    throw new Error(`Template #${id} has no element content`);
  return first.cloneNode(true);
}
function inScope(root, el) {
  const scope = el.closest("[data-scope]");
  return !scope || scope === root || !root.contains(scope);
}
function refs(root) {
  const map = {};
  const self = root;
  if (self.matches?.("[data-ref]"))
    map[self.dataset.ref] = self;
  root.querySelectorAll("[data-ref]").forEach((el) => {
    if (inScope(root, el))
      map[el.dataset.ref] = el;
  });
  return map;
}
var BIND_ALIAS = {
  text: "textContent",
  // XSS-safe; the right default for untrusted text
  html: "innerHTML",
  //  TRUSTED content only
  class: "className"
  // the DOM property for the `class` attribute
};
function applyBindings(root, data) {
  const targets = [
    ...root.matches?.("[data-bind]") ? [root] : [],
    ...[...root.querySelectorAll("[data-bind]")].filter((el) => inScope(root, el))
  ];
  targets.forEach((el) => {
    el.dataset.bind.split(";").forEach((rule) => {
      const [kind, field] = rule.split(":").map((s) => s.trim());
      if (!kind)
        return;
      const prop = BIND_ALIAS[kind] ?? kind;
      el[prop] = data[field];
    });
  });
}
function tracker() {
  const cleanups = [];
  return {
    track: (unsub) => {
      cleanups.push(unsub);
      return unsub;
    },
    dispose: () => {
      cleanups.forEach((fn) => fn());
      cleanups.length = 0;
    }
  };
}
function createView(mountFn) {
  const { track, dispose } = tracker();
  const api = mountFn(track) ?? {};
  return {
    ...api,
    destroy() {
      dispose();
      api.el?.remove();
    }
  };
}
function enhance(target, mountFn) {
  const el = typeof target === "string" ? document.querySelector(target) : target;
  if (!el)
    throw new Error(`enhance: no element matches ${JSON.stringify(target)}`);
  const { track, dispose } = tracker();
  const api = mountFn(el, track) ?? {};
  return {
    ...api,
    el,
    destroy() {
      dispose();
    }
  };
}
function delegate(root, handlers) {
  const seen = /* @__PURE__ */ new Set();
  const collect = (scope) => scope.querySelectorAll("[data-on]").forEach((el) => el.dataset.on.split(";").forEach((r) => seen.add(r.split(":")[0].trim())));
  if (root.matches?.("[data-on]")) {
    root.dataset.on.split(";").forEach((r) => seen.add(r.split(":")[0].trim()));
  }
  collect(root);
  document.querySelectorAll("template").forEach((t) => collect(t.content));
  const unsubs = [];
  seen.forEach((evt) => {
    const listener = (e) => {
      const el = e.target?.closest("[data-on]");
      if (!el || !root.contains(el) || !inScope(root, el))
        return;
      el.dataset.on.split(";").forEach((rule) => {
        const [type, action] = rule.split(":").map((s) => s.trim());
        if (type === evt && handlers[action])
          handlers[action](e, el);
      });
    };
    root.addEventListener(evt, listener);
    unsubs.push(() => root.removeEventListener(evt, listener));
  });
  return () => unsubs.forEach((u) => u());
}
function mount(track, slot, vf, props) {
  const view = typeof vf === "function" ? vf(props) : vf;
  track(view.destroy);
  if (view.el)
    slot.appendChild(view.el);
  return view;
}
function adoptTemplates(doc) {
  doc.querySelectorAll("template").forEach((t) => {
    if (t.id && !document.getElementById(t.id)) {
      document.body.appendChild(document.importNode(t, true));
    }
  });
}
function adoptStyles(doc, src) {
  doc.querySelectorAll("style").forEach((s) => {
    const clone = document.importNode(s, true);
    clone.dataset.vanillaSrc = src;
    document.head.appendChild(clone);
  });
}
function resolveAssetUrl(url, base = document.baseURI) {
  const u = new URL(url, base);
  u.username = "";
  u.password = "";
  return u.href;
}
var _templateLoads = /* @__PURE__ */ new Map();
function loadTemplates(url) {
  const abs = resolveAssetUrl(url);
  let p = _templateLoads.get(abs);
  if (!p) {
    p = fetch(abs).then((r) => r.text()).then((html) => adoptTemplates(new DOMParser().parseFromString(html, "text/html")));
    _templateLoads.set(abs, p);
  }
  return p;
}
var _componentLoads = /* @__PURE__ */ new Map();
function loadComponent(url) {
  const abs = resolveAssetUrl(url);
  let p = _componentLoads.get(abs);
  if (!p) {
    p = (async () => {
      const html = await fetch(abs).then((r) => r.text());
      const doc = new DOMParser().parseFromString(html, "text/html");
      adoptTemplates(doc);
      adoptStyles(doc, abs);
      const script = doc.querySelector('script[type="module"]');
      if (!script)
        return {};
      const blobUrl = URL.createObjectURL(new Blob([script.textContent ?? ""], { type: "text/javascript" }));
      try {
        return await import(__rewriteRelativeImportExtension(blobUrl));
      } finally {
        URL.revokeObjectURL(blobUrl);
      }
    })();
    _componentLoads.set(abs, p);
  }
  return p;
}

// src/color.ts
var NAMED = {
  transparent: "#00000000",
  black: "#000000",
  silver: "#c0c0c0",
  gray: "#808080",
  grey: "#808080",
  white: "#ffffff",
  maroon: "#800000",
  red: "#ff0000",
  purple: "#800080",
  fuchsia: "#ff00ff",
  magenta: "#ff00ff",
  green: "#008000",
  lime: "#00ff00",
  olive: "#808000",
  yellow: "#ffff00",
  navy: "#000080",
  blue: "#0000ff",
  teal: "#008080",
  aqua: "#00ffff",
  cyan: "#00ffff",
  orange: "#ffa500"
};
var clamp01 = (n) => n < 0 ? 0 : Math.min(n, 1);
function splitTopLevel(input, separator) {
  const out = [];
  let depth = 0;
  let cur = "";
  for (const ch of input) {
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    if (ch === separator && depth === 0) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}
function splitWhitespace(input) {
  const out = [];
  let depth = 0;
  let cur = "";
  for (const ch of input) {
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    if (/\s/.test(ch) && depth === 0) {
      if (cur) out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur) out.push(cur);
  return out;
}
function unwrapFn(input, name) {
  const lower = input.toLowerCase();
  if (!lower.startsWith(`${name}(`) || !input.endsWith(")")) return null;
  const inner = input.slice(name.length + 1, -1);
  let depth = 0;
  for (const ch of inner) {
    if (ch === "(") depth++;
    else if (ch === ")") {
      depth--;
      if (depth < 0) return null;
    }
  }
  return depth === 0 ? inner : null;
}
function parseNumeric(token, pctBasis) {
  const t = token.trim().toLowerCase();
  if (t === "none") return 0;
  if (t.endsWith("%")) {
    const n2 = Number(t.slice(0, -1));
    return Number.isFinite(n2) ? n2 / 100 * pctBasis : null;
  }
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
function parseAngle(token) {
  const t = token.trim().toLowerCase();
  if (t === "none") return 0;
  const m = t.match(/^([+-]?[\d.]+)(deg|rad|grad|turn)?$/);
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n)) return null;
  switch (m[2]) {
    case "rad":
      return n * 180 / Math.PI;
    case "grad":
      return n * 0.9;
    case "turn":
      return n * 360;
    default:
      return n;
  }
}
function normalizeFnArgs(inner) {
  const slash = splitTopLevel(inner, "/");
  if (slash.length === 2) {
    const parts = splitWhitespace(slash[0]);
    return parts.length === 3 ? { parts, alpha: slash[1] } : null;
  }
  if (slash.length > 2) return null;
  const commas = splitTopLevel(inner, ",");
  if (commas.length === 3) return { parts: commas, alpha: null };
  if (commas.length === 4) {
    return { parts: commas.slice(0, 3), alpha: commas[3] };
  }
  if (commas.length === 1) {
    const parts = splitWhitespace(inner);
    if (parts.length === 3) return { parts, alpha: null };
  }
  return null;
}
function parseAlpha(token) {
  if (token === null) return 1;
  const n = parseNumeric(token, 1);
  return n === null ? null : clamp01(n);
}
function hslToRgb(h, s, l) {
  h = (h % 360 + 360) % 360;
  s = clamp01(s);
  l = clamp01(l);
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(h / 60 % 2 - 1));
  const m = l - c / 2;
  const seg = Math.floor(h / 60) % 6;
  const rgb2 = seg === 0 ? [c, x, 0] : seg === 1 ? [x, c, 0] : seg === 2 ? [0, c, x] : seg === 3 ? [0, x, c] : seg === 4 ? [x, 0, c] : [c, 0, x];
  return [rgb2[0] + m, rgb2[1] + m, rgb2[2] + m];
}
function parseColor(value) {
  const input = value.trim();
  if (!input) return null;
  const named2 = NAMED[input.toLowerCase()];
  if (named2) return parseColor(named2);
  if (input.startsWith("#")) {
    let hex = input.slice(1);
    if (!/^[0-9a-fA-F]+$/.test(hex)) return null;
    if (hex.length === 3 || hex.length === 4) {
      hex = hex.split("").map((c) => c + c).join("");
    }
    if (hex.length !== 6 && hex.length !== 8) return null;
    return {
      r: parseInt(hex.slice(0, 2), 16) / 255,
      g: parseInt(hex.slice(2, 4), 16) / 255,
      b: parseInt(hex.slice(4, 6), 16) / 255,
      a: hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1
    };
  }
  for (const name of ["rgba", "rgb"]) {
    const inner = unwrapFn(input, name);
    if (inner === null) continue;
    const args = normalizeFnArgs(inner);
    if (!args) return null;
    const [r, g, b] = args.parts.map((p) => parseNumeric(p, 255));
    const a = parseAlpha(args.alpha);
    if (r === null || g === null || b === null || a === null) return null;
    return { r: clamp01(r / 255), g: clamp01(g / 255), b: clamp01(b / 255), a };
  }
  for (const name of ["hsla", "hsl"]) {
    const inner = unwrapFn(input, name);
    if (inner === null) continue;
    const args = normalizeFnArgs(inner);
    if (!args) return null;
    const h = parseAngle(args.parts[0]);
    const s = parseNumeric(args.parts[1], 1);
    const l = parseNumeric(args.parts[2], 1);
    const a = parseAlpha(args.alpha);
    if (h === null || s === null || l === null || a === null) return null;
    const sNorm = args.parts[1].trim().endsWith("%") ? s : s / 100;
    const lNorm = args.parts[2].trim().endsWith("%") ? l : l / 100;
    const [r, g, b] = hslToRgb(h, sNorm, lNorm);
    return { r: clamp01(r), g: clamp01(g), b: clamp01(b), a };
  }
  const oklabInner = unwrapFn(input, "oklab");
  if (oklabInner !== null) {
    const args = normalizeFnArgs(oklabInner);
    if (!args) return null;
    const L = parseNumeric(args.parts[0], 1);
    const A = parseNumeric(args.parts[1], 0.4);
    const B = parseNumeric(args.parts[2], 0.4);
    const alpha = parseAlpha(args.alpha);
    if (L === null || A === null || B === null || alpha === null) return null;
    return { ...oklabToSrgb(L, A, B), a: alpha };
  }
  const oklchInner = unwrapFn(input, "oklch");
  if (oklchInner !== null) {
    const args = normalizeFnArgs(oklchInner);
    if (!args) return null;
    const L = parseNumeric(args.parts[0], 1);
    const C = parseNumeric(args.parts[1], 0.4);
    const H = parseAngle(args.parts[2]);
    const alpha = parseAlpha(args.alpha);
    if (L === null || C === null || H === null || alpha === null) return null;
    const rad = H * Math.PI / 180;
    return {
      ...oklabToSrgb(L, C * Math.cos(rad), C * Math.sin(rad)),
      a: alpha
    };
  }
  return null;
}
function formatColor(color) {
  const to255 = (n) => Math.round(clamp01(n) * 255);
  const r = to255(color.r);
  const g = to255(color.g);
  const b = to255(color.b);
  const a = clamp01(color.a);
  if (a >= 0.9995) {
    return `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
  }
  return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(3))})`;
}
var toLinear = (c) => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
var toGamma = (c) => c <= 31308e-7 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
function srgbToOklab(r, g, b) {
  const lr = toLinear(r);
  const lg = toLinear(g);
  const lb = toLinear(b);
  const l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb;
  const m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb;
  const s = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb;
  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);
  return [
    0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_
  ];
}
function oklabToSrgb(L, A, B) {
  const l_ = L + 0.3963377774 * A + 0.2158037573 * B;
  const m_ = L - 0.1055613458 * A - 0.0638541728 * B;
  const s_ = L - 0.0894841775 * A - 1.291485548 * B;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  const lr = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const lb = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  return {
    r: clamp01(toGamma(lr)),
    g: clamp01(toGamma(lg)),
    b: clamp01(toGamma(lb))
  };
}
function toSpace(color, space) {
  switch (space) {
    case "srgb":
      return [color.r, color.g, color.b];
    case "srgb-linear":
      return [toLinear(color.r), toLinear(color.g), toLinear(color.b)];
    case "oklab":
      return srgbToOklab(color.r, color.g, color.b);
  }
}
function fromSpace(coords, space) {
  switch (space) {
    case "srgb":
      return {
        r: clamp01(coords[0]),
        g: clamp01(coords[1]),
        b: clamp01(coords[2])
      };
    case "srgb-linear":
      return {
        r: clamp01(toGamma(coords[0])),
        g: clamp01(toGamma(coords[1])),
        b: clamp01(toGamma(coords[2]))
      };
    case "oklab":
      return oklabToSrgb(coords[0], coords[1], coords[2]);
  }
}
function mixColors(space, c1, p1, c2, p2) {
  let a1;
  let a2;
  if (p1 !== null && p2 !== null) {
    a1 = p1;
    a2 = p2;
  } else if (p1 !== null) {
    a1 = p1;
    a2 = 100 - a1;
  } else if (p2 !== null) {
    a2 = p2;
    a1 = 100 - a2;
  } else {
    a1 = 50;
    a2 = 50;
  }
  a1 = Math.max(0, Math.min(100, a1));
  a2 = Math.max(0, Math.min(100, a2));
  const sum = a1 + a2;
  if (sum === 0) return null;
  const w1 = a1 / sum;
  const w2 = a2 / sum;
  const alphaMultiplier = sum < 100 ? sum / 100 : 1;
  const s1 = toSpace(c1, space);
  const s2 = toSpace(c2, space);
  const alpha = w1 * c1.a + w2 * c2.a;
  const coords = [0, 1, 2].map((i) => {
    const mixed = w1 * s1[i] * c1.a + w2 * s2[i] * c2.a;
    return alpha === 0 ? 0 : mixed / alpha;
  });
  return { ...fromSpace(coords, space), a: clamp01(alpha * alphaMultiplier) };
}
function splitColorAndPct(arg) {
  const tokens = splitWhitespace(arg);
  const colorTokens = [];
  let pct = null;
  for (const token of tokens) {
    if (pct === null && /^[+-]?(\d+\.?\d*|\.\d+)%$/.test(token)) {
      pct = Number(token.slice(0, -1));
    } else {
      colorTokens.push(token);
    }
  }
  return { color: colorTokens.join(" "), pct };
}
function evaluateColorExpression(expr, lookup = () => void 0) {
  return evaluate(expr, lookup, /* @__PURE__ */ new Set());
}
function evaluate(expr, lookup, seen) {
  const input = expr.trim();
  if (!input) return null;
  const varInner = unwrapFn(input, "var");
  if (varInner !== null) {
    const args = splitTopLevel(varInner, ",");
    const name = args[0].trim().replace(/^--/, "");
    const fallback = args.length > 1 ? args.slice(1).join(",").trim() : null;
    if (seen.has(name)) return null;
    const value = lookup(name);
    if (value === void 0) {
      return fallback === null ? null : evaluate(fallback, lookup, seen);
    }
    const next = new Set(seen);
    next.add(name);
    return evaluate(value, lookup, next);
  }
  const mixInner = unwrapFn(input, "color-mix");
  if (mixInner !== null) {
    const args = splitTopLevel(mixInner, ",");
    if (args.length !== 3) return null;
    const spaceTokens = splitWhitespace(args[0]);
    if (spaceTokens.length !== 2 || spaceTokens[0].toLowerCase() !== "in") {
      return null;
    }
    const space = spaceTokens[1].toLowerCase();
    if (space !== "srgb" && space !== "srgb-linear" && space !== "oklab") return null;
    const left = splitColorAndPct(args[1]);
    const right = splitColorAndPct(args[2]);
    const c1 = evaluate(left.color, lookup, seen);
    const c2 = evaluate(right.color, lookup, seen);
    if (!c1 || !c2) return null;
    return mixColors(space, c1, left.pct, c2, right.pct);
  }
  return parseColor(input);
}
function rgba(color, alpha) {
  const parsed = parseColor(color);
  if (!parsed) throw new TypeError(`Unparseable color: ${color}`);
  return formatColor({ ...parsed, a: clamp01(parsed.a * alpha) });
}

// src/flip.ts
function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function flipRing(ring, primary) {
  const current = isPlainObject(ring) ? ring.DEFAULT : ring;
  if (typeof current !== "string" || typeof primary !== "string") return ring;
  const from = evaluateColorExpression(current);
  const to = evaluateColorExpression(primary);
  if (!from || !to) return ring;
  const value = formatColor({ ...to, a: from.a });
  return isPlainObject(ring) ? { DEFAULT: value } : value;
}
function flipMode(mode, path) {
  const intent = mode?.colors?.intent;
  for (const key of ["primary", "accent"]) {
    if (!isPlainObject(intent) || !isPlainObject(intent[key])) {
      throw new Error(
        `flipThemeSchema: "${path}.colors.intent.${key}" is missing. A flip needs both "primary" and "accent" in every mode.`
      );
    }
  }
  const flipped = structuredClone(mode);
  const { primary, accent } = flipped.colors.intent;
  flipped.colors.intent.primary = accent;
  flipped.colors.intent.accent = primary;
  const single = flipped.colors.role?.single;
  if (isPlainObject(single) && single.ring !== void 0) {
    single.ring = flipRing(single.ring, accent.DEFAULT);
  }
  return flipped;
}
function flipThemeSchema(theme60) {
  if (!isPlainObject(theme60) || !isPlainObject(theme60.light)) {
    throw new Error(
      `flipThemeSchema: "theme" must be a complete ThemeSchema with a "light" mode (e.g. a bundled theme).`
    );
  }
  return {
    light: flipMode(theme60.light, "light"),
    ...theme60.dark ? { dark: flipMode(theme60.dark, "dark") } : {}
  };
}

// src/generate.ts
function staticValue(value, lookup) {
  if (!value.includes("color-mix(")) return null;
  const resolved = evaluateColorExpression(value, lookup);
  return resolved ? formatColor(resolved) : null;
}
function resolveStaticOverrides(tokens) {
  const lookup = (name) => tokens[name];
  const out = {};
  for (const [key, value] of Object.entries(tokens)) {
    const literal = staticValue(value, lookup);
    if (literal !== null) out[key] = literal;
  }
  return out;
}
function resolveStaticTokens(tokens) {
  return { ...tokens, ...resolveStaticOverrides(tokens) };
}
function normalizePrefix(prefix) {
  if (prefix === "") return "";
  return prefix.endsWith("-") ? prefix : `${prefix}-`;
}
var TokenSchemaError = class extends Error {
  name = "TokenSchemaError";
};
var MERGE_HINT = "To override parts of an existing theme, merge your overrides over a complete base first: mergeThemeSchema(base, overrides).";
function isPlainObject2(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function assertSchemaContainers(schema) {
  const bad = (path, got) => {
    throw new TokenSchemaError(
      `Invalid TokenSchema: "${path}" is ${got === void 0 ? "missing" : "not an object"} \u2014 a complete schema has the shape { colors: { intent, role: { paired, single } } }. ${MERGE_HINT}`
    );
  };
  if (!isPlainObject2(schema)) bad("(schema)", schema);
  if (!isPlainObject2(schema.colors)) bad("colors", schema.colors);
  if (!isPlainObject2(schema.colors.intent)) bad("colors.intent", schema.colors.intent);
  if (!isPlainObject2(schema.colors.role)) bad("colors.role", schema.colors.role);
  if (!isPlainObject2(schema.colors.role.paired)) {
    bad("colors.role.paired", schema.colors.role.paired);
  }
  if (!isPlainObject2(schema.colors.role.single)) {
    bad("colors.role.single", schema.colors.role.single);
  }
}
function assertColorPair(value, path) {
  if (!isPlainObject2(value)) {
    throw new TokenSchemaError(
      `Invalid TokenSchema: "${path}" must be an object with string "DEFAULT" and "foreground" (got ${describe(value)}). ${MERGE_HINT}`
    );
  }
  for (const key of ["DEFAULT", "foreground"]) {
    if (typeof value[key] !== "string") {
      throw new TokenSchemaError(
        `Invalid TokenSchema: "${path}" must declare a string "${key}" (got ${describe(value[key])}). ${MERGE_HINT}`
      );
    }
  }
  assertOptionalStates(
    value,
    ["hover", "active", "foregroundHover", "foregroundActive"],
    path
  );
}
function assertOptionalStates(value, keys, path) {
  for (const key of keys) {
    const v = value[key];
    if (v !== void 0 && v !== null && typeof v !== "string") {
      throw new TokenSchemaError(
        `Invalid TokenSchema: "${path}.${key}" must be a string when present (got ${describe(v)}). ${MERGE_HINT}`
      );
    }
  }
}
function assertSingleColor(value, path) {
  if (typeof value === "string") return;
  if (!isPlainObject2(value) || typeof value.DEFAULT !== "string") {
    throw new TokenSchemaError(
      `Invalid TokenSchema: "${path}" must be a string or an object with a string "DEFAULT" (got ${describe(value)}). ${MERGE_HINT}`
    );
  }
  assertOptionalStates(value, ["hover", "active"], path);
}
function describe(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "an array";
  if (typeof value === "object") {
    return `an object with keys [${Object.keys(value).join(", ")}]`;
  }
  return typeof value === "string" ? JSON.stringify(value) : String(value);
}
function isSingleColorObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) && "DEFAULT" in value;
}
function deriveColorMixStates(cssVarRef, strategy) {
  const target = strategy.kind === "contrast" ? strategy.mode === "light" ? "black" : "white" : strategy.ref;
  return {
    hover: `color-mix(in oklab, ${cssVarRef}, ${target} 10%)`,
    active: `color-mix(in oklab, ${cssVarRef}, ${target} 20%)`
  };
}
function fillPairStates(pair, prefix, key, strategy) {
  if (pair.hover !== void 0 && pair.active !== void 0) return pair;
  const derived = deriveColorMixStates(`var(--${prefix}color-${key})`, strategy);
  return {
    ...pair,
    hover: pair.hover ?? derived.hover,
    active: pair.active ?? derived.active
  };
}
function fillColorValueStates(color, prefix, key, strategy) {
  if (color.hover !== void 0 && color.active !== void 0) return color;
  const derived = deriveColorMixStates(`var(--${prefix}color-${key})`, strategy);
  return {
    ...color,
    hover: color.hover ?? derived.hover,
    active: color.active ?? derived.active
  };
}
function generatePairedColorTokens(tokens, key, pair, prefix) {
  tokens[`${prefix}color-${key}`] = pair.DEFAULT;
  tokens[`${prefix}color-${key}-hover`] = pair.hover ?? pair.DEFAULT;
  tokens[`${prefix}color-${key}-active`] = pair.active ?? pair.DEFAULT;
  tokens[`${prefix}color-${key}-foreground`] = pair.foreground;
  tokens[`${prefix}color-${key}-foreground-hover`] = pair.foregroundHover ?? pair.foreground;
  tokens[`${prefix}color-${key}-foreground-active`] = pair.foregroundActive ?? pair.foreground;
}
function generateSingleColorTokens(tokens, key, color, prefix) {
  if (isSingleColorObject(color)) {
    tokens[`${prefix}color-${key}`] = color.DEFAULT;
    tokens[`${prefix}color-${key}-hover`] = color.hover ?? color.DEFAULT;
    tokens[`${prefix}color-${key}-active`] = color.active ?? color.DEFAULT;
  } else {
    tokens[`${prefix}color-${key}`] = color;
    tokens[`${prefix}color-${key}-hover`] = color;
    tokens[`${prefix}color-${key}-active`] = color;
  }
}
function generateCssTokens(schema, prefix, options = {}) {
  const opts = typeof options === "string" ? { mode: options } : options;
  const mode = opts.mode ?? "light";
  const deriveStates = opts.deriveStates ?? true;
  const surfaceContrast = opts.surfaceForegroundContrast ?? 50;
  const fallback = opts.fallback ?? "none";
  assertSchemaContainers(schema);
  const p = normalizePrefix(prefix);
  const tokens = {};
  let referencesForeground = false;
  const intentStrategy = { kind: "contrast", mode };
  for (const [key, pair] of Object.entries(schema.colors.intent)) {
    assertColorPair(pair, `colors.intent.${key}`);
    const filled2 = deriveStates ? fillPairStates(pair, p, key, intentStrategy) : pair;
    generatePairedColorTokens(tokens, key, filled2, p);
  }
  const contrastMix = mode === "light" ? "black" : "white";
  for (const key of Object.keys(schema.colors.intent)) {
    tokens[`${p}color-surface-${key}`] = `color-mix(in srgb, var(--${p}color-${key}) 15%, var(--${p}color-background))`;
    tokens[`${p}color-surface-${key}-foreground`] = `color-mix(in srgb, var(--${p}color-${key}), ${contrastMix} ${surfaceContrast}%)`;
    tokens[`${p}color-surface-${key}-border`] = `color-mix(in srgb, var(--${p}color-${key}) 30%, var(--${p}color-background))`;
  }
  const roleStrategy = {
    kind: "foreground",
    ref: `var(--${p}color-foreground)`
  };
  for (const [key, pair] of Object.entries(schema.colors.role.paired)) {
    assertColorPair(pair, `colors.role.paired.${key}`);
    const derive = key !== "background" && deriveStates;
    if (derive && (pair.hover === void 0 || pair.active === void 0)) {
      referencesForeground = true;
    }
    const filled2 = derive ? fillPairStates(pair, p, key, roleStrategy) : pair;
    generatePairedColorTokens(tokens, key, filled2, p);
  }
  for (const [key, color] of Object.entries(schema.colors.role.single)) {
    assertSingleColor(color, `colors.role.single.${key}`);
    if (isSingleColorObject(color) && deriveStates) {
      if (color.hover === void 0 || color.active === void 0) {
        referencesForeground = true;
      }
      generateSingleColorTokens(
        tokens,
        key,
        fillColorValueStates(color, p, key, roleStrategy),
        p
      );
    } else {
      generateSingleColorTokens(tokens, key, color, p);
    }
  }
  if (Object.keys(schema.colors.intent).length > 0 && tokens[`${p}color-background`] === void 0) {
    throw new TokenSchemaError(
      `Invalid TokenSchema: "colors.role.paired.background" is required when intent colors are present \u2014 every surface-{intent} token references var(--${p}color-background), which this schema's output would never declare. ${MERGE_HINT}`
    );
  }
  if (referencesForeground && tokens[`${p}color-foreground`] === void 0) {
    throw new TokenSchemaError(
      `Invalid TokenSchema: "colors.role.single.foreground" is required when role hover/active states are derived \u2014 derived values reference var(--${p}color-foreground), which this schema's output would never declare. Declare it, or pass deriveStates: false. ${MERGE_HINT}`
    );
  }
  return fallback === "static" ? resolveStaticTokens(tokens) : tokens;
}
function getBaseColor(key) {
  const match = key.match(/color-([a-z]+)/);
  return match ? match[1] : key;
}
function toCssString(tokens, selector = ":root") {
  const keys = Object.keys(tokens);
  if (keys.length === 0) return `${selector} {
}
`;
  const maxLen = Math.max(...keys.map((k) => `--${k}`.length));
  const groups = /* @__PURE__ */ new Map();
  for (const [key, value] of Object.entries(tokens)) {
    const base = getBaseColor(key);
    let group = groups.get(base);
    if (!group) {
      group = [];
      groups.set(base, group);
    }
    group.push([key, value]);
  }
  const formatVar = ([key, value]) => {
    const cssKey = `--${key}:`;
    return `	${cssKey.padEnd(maxLen + 1)} ${value};`;
  };
  const parts = [];
  for (const entries of groups.values()) {
    parts.push(entries.map(formatVar).join("\n"));
  }
  return `${selector} {
${parts.join("\n\n")}
}
`;
}

// src/themes/mod.ts
var mod_exports = {};
__export(mod_exports, {
  amberOliveSafari: () => amber_olive_safari_default,
  blueOrange: () => blue_orange_default,
  bundledThemeNames: () => bundledThemeNames,
  bundledThemes: () => bundledThemes,
  coralAmber: () => coral_amber_default,
  cyanAmber: () => cyan_amber_default,
  cyanFuchsia: () => cyan_fuchsia_default,
  cyanInk: () => cyan_ink_default,
  cyanRed: () => cyan_red_default,
  cyanSlate: () => cyan_slate_default,
  cyanViolet: () => cyan_violet_default,
  disco: () => disco_default,
  electricLemonade: () => electric_lemonade_default,
  emeraldAmberForest: () => emerald_amber_forest_default,
  emeraldPink: () => emerald_pink_default,
  fuchsiaEmerald: () => fuchsia_emerald_default,
  getBundledTheme: () => getBundledTheme,
  gray: () => gray_default,
  hummingbird: () => hummingbird_default,
  indigoAmber: () => indigo_amber_default,
  limeFuchsiaNeon: () => lime_fuchsia_neon_default,
  mauve: () => mauve_default,
  mauveLimeElectric: () => mauve_lime_electric_default,
  mauveTeal: () => mauve_teal_default,
  mintGraphite: () => mint_graphite_default,
  mist: () => mist_default,
  mistIndigoFjord: () => mist_indigo_fjord_default,
  mistVioletAurora: () => mist_violet_aurora_default,
  monokaiCyan: () => monokai_cyan_default,
  monokaiGreen: () => monokai_green_default,
  monokaiPink: () => monokai_pink_default,
  nebula: () => nebula_default,
  nightCandy: () => night_candy_default,
  oldGlory: () => old_glory_default,
  olive: () => olive_default,
  oliveAmberSafari: () => olive_amber_safari_default,
  orangePinkSunset: () => orange_pink_sunset_default,
  peacock: () => peacock_default,
  pinkEmerald: () => pink_emerald_default,
  pinkTeal: () => pink_teal_default,
  purpleYellow: () => purple_yellow_default,
  rainbow: () => rainbow_default,
  redBlue: () => red_blue_default,
  redCyan: () => red_cyan_default,
  redSky: () => red_sky_default,
  redSkySlate: () => red_sky_slate_default,
  roseTeal: () => rose_teal_default,
  skyAmber: () => sky_amber_default,
  slateCyan: () => slate_cyan_default,
  slateTealOcean: () => slate_teal_ocean_default,
  stone: () => stone_default,
  stoneOrangeEarth: () => stone_orange_earth_default,
  stoneTealOasis: () => stone_teal_oasis_default,
  taupe: () => taupe_default,
  taupeOliveClay: () => taupe_olive_clay_default,
  taupeRoseBlush: () => taupe_rose_blush_default,
  tealRose: () => teal_rose_default,
  themeNames: () => themeNames,
  velvet: () => velvet_default,
  violetLime: () => violet_lime_default,
  violetRoseDusk: () => violet_rose_dusk_default,
  watermelon: () => watermelon_default,
  zinc: () => zinc_default
});

// src/colors.ts
var colors = {
  black: "#000000",
  white: "#ffffff",
  slate: {
    50: "#f8fafc",
    100: "#f1f5f9",
    200: "#e2e8f0",
    300: "#cbd5e1",
    400: "#94a3b8",
    500: "#64748b",
    600: "#475569",
    700: "#334155",
    800: "#1e293b",
    900: "#0f172a",
    950: "#020617"
  },
  gray: {
    50: "#f9fafb",
    100: "#f3f4f6",
    200: "#e5e7eb",
    300: "#d1d5db",
    400: "#9ca3af",
    500: "#6b7280",
    600: "#4b5563",
    700: "#374151",
    800: "#1f2937",
    900: "#111827",
    950: "#030712"
  },
  zinc: {
    50: "#fafafa",
    100: "#f4f4f5",
    200: "#e4e4e7",
    300: "#d4d4d8",
    400: "#a1a1aa",
    500: "#71717a",
    600: "#52525b",
    700: "#3f3f46",
    800: "#27272a",
    900: "#18181b",
    950: "#09090b"
  },
  neutral: {
    50: "#fafafa",
    100: "#f5f5f5",
    200: "#e5e5e5",
    300: "#d4d4d4",
    400: "#a3a3a3",
    500: "#737373",
    600: "#525252",
    700: "#404040",
    800: "#262626",
    900: "#171717",
    950: "#0a0a0a"
  },
  olive: {
    50: "#fbfbf9",
    100: "#f4f4f0",
    200: "#e8e8e3",
    300: "#d8d8d0",
    400: "#abab9c",
    500: "#7c7c67",
    600: "#5b5b4b",
    700: "#474739",
    800: "#2b2b22",
    900: "#1d1d16",
    950: "#0c0c09"
  },
  stone: {
    50: "#fafaf9",
    100: "#f5f5f4",
    200: "#e7e5e4",
    300: "#d6d3d1",
    400: "#a8a29e",
    500: "#78716c",
    600: "#57534e",
    700: "#44403c",
    800: "#292524",
    900: "#1c1917",
    950: "#0c0a09"
  },
  taupe: {
    50: "#fbfaf9",
    100: "#f3f1f1",
    200: "#e8e4e3",
    300: "#d8d2d0",
    400: "#aba09c",
    500: "#7c6d67",
    600: "#5b4f4b",
    700: "#473c39",
    800: "#2b2422",
    900: "#1d1816",
    950: "#0c0a09"
  },
  red: {
    50: "#fef2f2",
    100: "#fee2e2",
    200: "#fecaca",
    300: "#fca5a5",
    400: "#f87171",
    500: "#ef4444",
    600: "#dc2626",
    700: "#b91c1c",
    800: "#991b1b",
    900: "#7f1d1d",
    950: "#450a0a"
  },
  orange: {
    50: "#fff7ed",
    100: "#ffedd5",
    200: "#fed7aa",
    300: "#fdba74",
    400: "#fb923c",
    500: "#f97316",
    600: "#ea580c",
    700: "#c2410c",
    800: "#9a3412",
    900: "#7c2d12",
    950: "#431407"
  },
  amber: {
    50: "#fffbeb",
    100: "#fef3c7",
    200: "#fde68a",
    300: "#fcd34d",
    400: "#fbbf24",
    500: "#f59e0b",
    600: "#d97706",
    700: "#b45309",
    800: "#92400e",
    900: "#78350f",
    950: "#451a03"
  },
  yellow: {
    50: "#fefce8",
    100: "#fef9c3",
    200: "#fef08a",
    300: "#fde047",
    400: "#facc15",
    500: "#eab308",
    600: "#ca8a04",
    700: "#a16207",
    800: "#854d0e",
    900: "#713f12",
    950: "#422006"
  },
  lime: {
    50: "#f7fee7",
    100: "#ecfccb",
    200: "#d9f99d",
    300: "#bef264",
    400: "#a3e635",
    500: "#84cc16",
    600: "#65a30d",
    700: "#4d7c0f",
    800: "#3f6212",
    900: "#365314",
    950: "#1a2e05"
  },
  mauve: {
    50: "#fafafa",
    100: "#f3f1f3",
    200: "#e7e4e7",
    300: "#d7d0d7",
    400: "#a89ea9",
    500: "#79697b",
    600: "#594c5b",
    700: "#463947",
    800: "#2a212c",
    900: "#1d161e",
    950: "#0c090c"
  },
  mist: {
    50: "#f9fbfb",
    100: "#f1f3f3",
    200: "#e3e7e8",
    300: "#d0d6d8",
    400: "#9ca8ab",
    500: "#67787c",
    600: "#4b585b",
    700: "#394447",
    800: "#22292b",
    900: "#161b1d",
    950: "#090b0c"
  },
  green: {
    50: "#f0fdf4",
    100: "#dcfce7",
    200: "#bbf7d0",
    300: "#86efac",
    400: "#4ade80",
    500: "#22c55e",
    600: "#16a34a",
    700: "#15803d",
    800: "#166534",
    900: "#14532d",
    950: "#052e16"
  },
  emerald: {
    50: "#ecfdf5",
    100: "#d1fae5",
    200: "#a7f3d0",
    300: "#6ee7b7",
    400: "#34d399",
    500: "#10b981",
    600: "#059669",
    700: "#047857",
    800: "#065f46",
    900: "#064e3b",
    950: "#022c22"
  },
  teal: {
    50: "#f0fdfa",
    100: "#ccfbf1",
    200: "#99f6e4",
    300: "#5eead4",
    400: "#2dd4bf",
    500: "#14b8a6",
    600: "#0d9488",
    700: "#0f766e",
    800: "#115e59",
    900: "#134e4a",
    950: "#042f2e"
  },
  cyan: {
    50: "#ecfeff",
    100: "#cffafe",
    200: "#a5f3fc",
    300: "#67e8f9",
    400: "#22d3ee",
    500: "#06b6d4",
    600: "#0891b2",
    700: "#0e7490",
    800: "#155e75",
    900: "#164e63",
    950: "#083344"
  },
  sky: {
    50: "#f0f9ff",
    100: "#e0f2fe",
    200: "#bae6fd",
    300: "#7dd3fc",
    400: "#38bdf8",
    500: "#0ea5e9",
    600: "#0284c7",
    700: "#0369a1",
    800: "#075985",
    900: "#0c4a6e",
    950: "#082f49"
  },
  blue: {
    50: "#eff6ff",
    100: "#dbeafe",
    200: "#bfdbfe",
    300: "#93c5fd",
    400: "#60a5fa",
    500: "#3b82f6",
    600: "#2563eb",
    700: "#1d4ed8",
    800: "#1e40af",
    900: "#1e3a8a",
    950: "#172554"
  },
  indigo: {
    50: "#eef2ff",
    100: "#e0e7ff",
    200: "#c7d2fe",
    300: "#a5b4fc",
    400: "#818cf8",
    500: "#6366f1",
    600: "#4f46e5",
    700: "#4338ca",
    800: "#3730a3",
    900: "#312e81",
    950: "#1e1b4b"
  },
  violet: {
    50: "#f5f3ff",
    100: "#ede9fe",
    200: "#ddd6fe",
    300: "#c4b5fd",
    400: "#a78bfa",
    500: "#8b5cf6",
    600: "#7c3aed",
    700: "#6d28d9",
    800: "#5b21b6",
    900: "#4c1d95",
    950: "#2e1065"
  },
  purple: {
    50: "#faf5ff",
    100: "#f3e8ff",
    200: "#e9d5ff",
    300: "#d8b4fe",
    400: "#c084fc",
    500: "#a855f7",
    600: "#9333ea",
    700: "#7e22ce",
    800: "#6b21a8",
    900: "#581c87",
    950: "#3b0764"
  },
  fuchsia: {
    50: "#fdf4ff",
    100: "#fae8ff",
    200: "#f5d0fe",
    300: "#f0abfc",
    400: "#e879f9",
    500: "#d946ef",
    600: "#c026d3",
    700: "#a21caf",
    800: "#86198f",
    900: "#701a75",
    950: "#4a044e"
  },
  pink: {
    50: "#fdf2f8",
    100: "#fce7f3",
    200: "#fbcfe8",
    300: "#f9a8d4",
    400: "#f472b6",
    500: "#ec4899",
    600: "#db2777",
    700: "#be185d",
    800: "#9d174d",
    900: "#831843",
    950: "#500724"
  },
  rose: {
    50: "#fff1f2",
    100: "#ffe4e6",
    200: "#fecdd3",
    300: "#fda4af",
    400: "#fb7185",
    500: "#f43f5e",
    600: "#e11d48",
    700: "#be123c",
    800: "#9f1239",
    900: "#881337",
    950: "#4c0519"
  }
};

// src/themes/_info.ts
var infoBlue08 = {
  50: "#eff6ff",
  100: "#dbeafe",
  200: "#bfdbfe",
  300: "#9bc5f3",
  400: "#80a5d4",
  500: "#6b88b8",
  600: "#57709f",
  700: "#495f8e",
  800: "#394d7a",
  900: "#2d406d",
  950: "#182650"
};
var infoBlue11 = {
  50: "#eff6ff",
  100: "#dbeafe",
  200: "#bfdbfe",
  300: "#93c5fd",
  400: "#72a6e6",
  500: "#5f87c9",
  600: "#4d6fb0",
  700: "#405d9e",
  800: "#314a8a",
  900: "#253e7c",
  950: "#172554"
};

// src/themes/amber-olive-safari.ts
var light = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.amber[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.olive[700],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.olive[50],
          foreground: colors.olive[900]
        },
        muted: {
          DEFAULT: colors.olive[100],
          foreground: colors.olive[600]
        },
        surface: {
          DEFAULT: colors.olive[200],
          foreground: colors.olive[900]
        },
        "surface-1": {
          DEFAULT: colors.olive[300],
          foreground: colors.olive[900]
        }
      },
      single: {
        foreground: colors.olive[900],
        border: {
          DEFAULT: rgba(colors.olive[900], 0.15)
        },
        input: {
          DEFAULT: colors.olive[50],
          hover: colors.olive[100]
        },
        ring: rgba(colors.amber[600], 0.2)
      }
    }
  }
};
var dark = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.amber[600],
        foreground: colors.black
      },
      accent: {
        DEFAULT: colors.olive[400],
        foreground: colors.black
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.olive[900],
          foreground: colors.olive[50]
        },
        muted: {
          DEFAULT: colors.olive[800],
          foreground: colors.olive[400]
        },
        surface: {
          DEFAULT: colors.olive[700],
          foreground: colors.olive[300]
        },
        "surface-1": {
          DEFAULT: colors.olive[600],
          foreground: colors.olive[200]
        }
      },
      single: {
        foreground: colors.olive[50],
        border: {
          DEFAULT: rgba(colors.olive[50], 0.15)
        },
        input: {
          DEFAULT: colors.olive[900],
          hover: colors.olive[800]
        },
        ring: rgba(colors.amber[500], 0.25)
      }
    }
  }
};
var theme = { light, dark };
var amber_olive_safari_default = theme;

// src/themes/blue-orange.ts
var light2 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.blue[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.orange[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.orange[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.stone[900]
        },
        muted: {
          DEFAULT: colors.stone[100],
          foreground: colors.stone[600]
        },
        surface: {
          DEFAULT: colors.stone[200],
          foreground: colors.stone[900]
        },
        "surface-1": {
          DEFAULT: colors.stone[300],
          foreground: colors.stone[900]
        }
      },
      single: {
        foreground: colors.stone[900],
        border: {
          DEFAULT: rgba(colors.stone[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.stone[50]
        },
        ring: rgba(colors.blue[600], 0.2)
      }
    }
  }
};
var dark2 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.blue[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.orange[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.orange[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.stone[900],
          foreground: colors.stone[50]
        },
        muted: {
          DEFAULT: colors.stone[800],
          foreground: colors.stone[400]
        },
        surface: {
          DEFAULT: colors.stone[700],
          foreground: colors.stone[300]
        },
        "surface-1": {
          DEFAULT: colors.stone[600],
          foreground: colors.stone[200]
        }
      },
      single: {
        foreground: colors.stone[50],
        border: {
          DEFAULT: rgba(colors.stone[50], 0.15)
        },
        input: {
          DEFAULT: colors.stone[900],
          hover: colors.stone[800]
        },
        ring: rgba(colors.blue[400], 0.25)
      }
    }
  }
};
var theme2 = { light: light2, dark: dark2 };
var blue_orange_default = theme2;

// src/themes/coral-amber.ts
var coral = "#c0442b";
var coralLight = "#cf5136";
var gold = "#f5c264";
var cream = {
  50: "#fdf3ec",
  100: "#f9e8dd",
  200: "#f3dccd",
  300: "#ecceba",
  500: "#8a6a58",
  600: "#705546",
  // added for muted text at 4.5:1 on every layer
  900: "#2a1c15"
};
var roast = {
  50: "#fbf1ea",
  200: "#e8d5c8",
  300: "#d3b8a6",
  400: "#b0917d",
  600: "#5a4133",
  700: "#453024",
  800: "#33221a",
  900: "#221610"
};
var light3 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: coral,
        foreground: colors.white
      },
      accent: {
        DEFAULT: gold,
        foreground: cream[900]
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: cream[50],
          foreground: cream[900]
        },
        muted: {
          DEFAULT: cream[100],
          foreground: cream[600]
        },
        surface: {
          DEFAULT: cream[200],
          foreground: cream[900]
        },
        "surface-1": {
          DEFAULT: cream[300],
          foreground: cream[900]
        }
      },
      single: {
        foreground: cream[900],
        border: {
          DEFAULT: rgba(cream[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: cream[50]
        },
        ring: rgba(coral, 0.2)
      }
    }
  }
};
var dark3 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: coralLight,
        foreground: colors.white
      },
      accent: {
        DEFAULT: gold,
        foreground: roast[900]
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: roast[900],
          foreground: roast[50]
        },
        muted: {
          DEFAULT: roast[800],
          foreground: roast[400]
        },
        surface: {
          DEFAULT: roast[700],
          foreground: roast[300]
        },
        "surface-1": {
          DEFAULT: roast[600],
          foreground: roast[200]
        }
      },
      single: {
        foreground: roast[50],
        border: {
          DEFAULT: rgba(roast[50], 0.15)
        },
        input: {
          DEFAULT: roast[900],
          hover: roast[800]
        },
        ring: rgba(coralLight, 0.25)
      }
    }
  }
};
var theme3 = { light: light3, dark: dark3 };
var coral_amber_default = theme3;

// src/themes/cyan-amber.ts
var light4 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.cyan[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.amber[400],
        foreground: colors.amber[950]
      },
      destructive: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.orange[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.mist[900]
        },
        muted: {
          DEFAULT: colors.mist[100],
          foreground: colors.mist[600]
        },
        surface: {
          DEFAULT: colors.mist[200],
          foreground: colors.mist[900]
        },
        "surface-1": {
          DEFAULT: colors.mist[300],
          foreground: colors.mist[900]
        }
      },
      single: {
        foreground: colors.mist[900],
        border: {
          DEFAULT: rgba(colors.mist[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.mist[50]
        },
        ring: rgba(colors.cyan[600], 0.2)
      }
    }
  }
};
var dark4 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.cyan[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.amber[400],
        foreground: colors.amber[950]
      },
      destructive: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.orange[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.mist[900],
          foreground: colors.mist[50]
        },
        muted: {
          DEFAULT: colors.mist[800],
          foreground: colors.mist[400]
        },
        surface: {
          DEFAULT: colors.mist[700],
          foreground: colors.mist[300]
        },
        "surface-1": {
          DEFAULT: colors.mist[600],
          foreground: colors.mist[200]
        }
      },
      single: {
        foreground: colors.mist[50],
        border: {
          DEFAULT: rgba(colors.mist[50], 0.15)
        },
        input: {
          DEFAULT: colors.mist[900],
          hover: colors.mist[800]
        },
        ring: rgba(colors.cyan[400], 0.25)
      }
    }
  }
};
var theme4 = { light: light4, dark: dark4 };
var cyan_amber_default = theme4;

// src/themes/cyan-fuchsia.ts
var light5 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.cyan[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.fuchsia[800],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.zinc[900]
        },
        muted: {
          DEFAULT: colors.zinc[100],
          foreground: colors.zinc[600]
        },
        surface: {
          DEFAULT: colors.zinc[200],
          foreground: colors.zinc[900]
        },
        "surface-1": {
          DEFAULT: colors.zinc[300],
          foreground: colors.zinc[900]
        }
      },
      single: {
        foreground: colors.zinc[900],
        border: {
          DEFAULT: rgba(colors.zinc[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.zinc[50]
        },
        ring: rgba(colors.cyan[600], 0.2)
      }
    }
  }
};
var dark5 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.cyan[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.fuchsia[300],
        foreground: colors.fuchsia[950]
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.zinc[900],
          foreground: colors.zinc[50]
        },
        muted: {
          DEFAULT: colors.zinc[800],
          foreground: colors.zinc[400]
        },
        surface: {
          DEFAULT: colors.zinc[700],
          foreground: colors.zinc[300]
        },
        "surface-1": {
          DEFAULT: colors.zinc[600],
          foreground: colors.zinc[200]
        }
      },
      single: {
        foreground: colors.zinc[50],
        border: {
          DEFAULT: rgba(colors.zinc[50], 0.15)
        },
        input: {
          DEFAULT: colors.zinc[900],
          hover: colors.zinc[800]
        },
        ring: rgba(colors.cyan[400], 0.25)
      }
    }
  }
};
var theme5 = { light: light5, dark: dark5 };
var cyan_fuchsia_default = theme5;

// src/themes/cyan-ink.ts
var light6 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.cyan[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.slate[900],
        foreground: colors.white,
        hover: colors.slate[800],
        active: colors.slate[700]
      },
      destructive: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue11[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.slate[900]
        },
        muted: {
          DEFAULT: colors.slate[100],
          foreground: colors.slate[600]
        },
        surface: {
          DEFAULT: colors.slate[200],
          foreground: colors.slate[900]
        },
        "surface-1": {
          DEFAULT: colors.slate[300],
          foreground: colors.slate[900]
        }
      },
      single: {
        foreground: colors.slate[900],
        border: {
          DEFAULT: rgba(colors.slate[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.slate[50]
        },
        ring: rgba(colors.cyan[600], 0.2)
      }
    }
  }
};
var dark6 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.cyan[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.slate[200],
        foreground: colors.slate[900],
        hover: colors.slate[300],
        active: colors.slate[400]
      },
      destructive: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue11[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.slate[900],
          foreground: colors.slate[50]
        },
        muted: {
          DEFAULT: colors.slate[800],
          foreground: colors.slate[400]
        },
        surface: {
          DEFAULT: colors.slate[700],
          foreground: colors.slate[300]
        },
        "surface-1": {
          DEFAULT: colors.slate[600],
          foreground: colors.slate[200]
        }
      },
      single: {
        foreground: colors.slate[50],
        border: {
          DEFAULT: rgba(colors.slate[50], 0.15)
        },
        input: {
          DEFAULT: colors.slate[900],
          hover: colors.slate[800]
        },
        ring: rgba(colors.cyan[400], 0.25)
      }
    }
  }
};
var theme6 = { light: light6, dark: dark6 };
var cyan_ink_default = theme6;

// src/themes/cyan-red.ts
var light7 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.cyan[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.orange[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.stone[900]
        },
        muted: {
          DEFAULT: colors.stone[100],
          foreground: colors.stone[600]
        },
        surface: {
          DEFAULT: colors.stone[200],
          foreground: colors.stone[900]
        },
        "surface-1": {
          DEFAULT: colors.stone[300],
          foreground: colors.stone[900]
        }
      },
      single: {
        foreground: colors.stone[900],
        border: {
          DEFAULT: rgba(colors.stone[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.stone[50]
        },
        ring: rgba(colors.cyan[600], 0.2)
      }
    }
  }
};
var dark7 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.cyan[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.orange[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.stone[900],
          foreground: colors.stone[50]
        },
        muted: {
          DEFAULT: colors.stone[800],
          foreground: colors.stone[400]
        },
        surface: {
          DEFAULT: colors.stone[700],
          foreground: colors.stone[300]
        },
        "surface-1": {
          DEFAULT: colors.stone[600],
          foreground: colors.stone[200]
        }
      },
      single: {
        foreground: colors.stone[50],
        border: {
          DEFAULT: rgba(colors.stone[50], 0.15)
        },
        input: {
          DEFAULT: colors.stone[900],
          hover: colors.stone[800]
        },
        ring: rgba(colors.cyan[400], 0.25)
      }
    }
  }
};
var theme7 = { light: light7, dark: dark7 };
var cyan_red_default = theme7;

// src/themes/cyan-slate.ts
var light8 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.cyan[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.slate[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue11[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.neutral[900]
        },
        muted: {
          DEFAULT: colors.neutral[100],
          foreground: colors.neutral[600]
        },
        surface: {
          DEFAULT: colors.neutral[200],
          foreground: colors.neutral[900]
        },
        "surface-1": {
          DEFAULT: colors.neutral[300],
          foreground: colors.neutral[900]
        }
      },
      single: {
        foreground: colors.neutral[900],
        border: {
          DEFAULT: rgba(colors.neutral[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.neutral[50]
        },
        ring: rgba(colors.cyan[600], 0.2)
      }
    }
  }
};
var dark8 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.cyan[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.slate[600],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue11[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.neutral[900],
          foreground: colors.neutral[50]
        },
        muted: {
          DEFAULT: colors.neutral[800],
          foreground: colors.neutral[400]
        },
        surface: {
          DEFAULT: colors.neutral[700],
          foreground: colors.neutral[300]
        },
        "surface-1": {
          DEFAULT: colors.neutral[600],
          foreground: colors.neutral[200]
        }
      },
      single: {
        foreground: colors.neutral[50],
        border: {
          DEFAULT: rgba(colors.neutral[50], 0.15)
        },
        input: {
          DEFAULT: colors.neutral[900],
          hover: colors.neutral[800]
        },
        ring: rgba(colors.cyan[400], 0.25)
      }
    }
  }
};
var theme8 = { light: light8, dark: dark8 };
var cyan_slate_default = theme8;

// src/themes/cyan-violet.ts
var light9 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.cyan[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.violet[800],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.gray[900]
        },
        muted: {
          DEFAULT: colors.gray[100],
          foreground: colors.gray[600]
        },
        surface: {
          DEFAULT: colors.gray[200],
          foreground: colors.gray[900]
        },
        "surface-1": {
          DEFAULT: colors.gray[300],
          foreground: colors.gray[900]
        }
      },
      single: {
        foreground: colors.gray[900],
        border: {
          DEFAULT: rgba(colors.gray[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.gray[50]
        },
        ring: rgba(colors.cyan[600], 0.2)
      }
    }
  }
};
var dark9 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.cyan[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.violet[300],
        foreground: colors.violet[950]
      },
      destructive: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.gray[900],
          foreground: colors.gray[50]
        },
        muted: {
          DEFAULT: colors.gray[800],
          foreground: colors.gray[400]
        },
        surface: {
          DEFAULT: colors.gray[700],
          foreground: colors.gray[300]
        },
        "surface-1": {
          DEFAULT: colors.gray[600],
          foreground: colors.gray[200]
        }
      },
      single: {
        foreground: colors.gray[50],
        border: {
          DEFAULT: rgba(colors.gray[50], 0.15)
        },
        input: {
          DEFAULT: colors.gray[900],
          hover: colors.gray[800]
        },
        ring: rgba(colors.cyan[400], 0.25)
      }
    }
  }
};
var theme9 = { light: light9, dark: dark9 };
var cyan_violet_default = theme9;

// src/themes/disco.ts
var light10 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.yellow[400],
        foreground: colors.black
      },
      accent: {
        DEFAULT: colors.pink[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.orange[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.mauve[50],
          foreground: colors.mauve[900]
        },
        muted: {
          DEFAULT: colors.mauve[100],
          foreground: colors.mauve[600]
        },
        surface: {
          DEFAULT: colors.mauve[200],
          foreground: colors.mauve[900]
        },
        "surface-1": {
          DEFAULT: colors.mauve[300],
          foreground: colors.mauve[900]
        }
      },
      single: {
        foreground: colors.mauve[900],
        border: {
          DEFAULT: rgba(colors.mauve[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.mauve[50]
        },
        ring: rgba(colors.yellow[400], 0.2)
      }
    }
  }
};
var dark10 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.yellow[400],
        foreground: colors.black
      },
      accent: {
        DEFAULT: colors.pink[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.orange[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.violet[950],
          foreground: colors.violet[50]
        },
        muted: {
          DEFAULT: colors.violet[900],
          foreground: colors.violet[300]
        },
        surface: {
          DEFAULT: colors.violet[800],
          foreground: colors.violet[200]
        },
        "surface-1": {
          DEFAULT: colors.violet[700],
          foreground: colors.violet[100]
        }
      },
      single: {
        foreground: colors.violet[50],
        border: {
          DEFAULT: rgba(colors.violet[50], 0.15)
        },
        input: {
          DEFAULT: colors.violet[950],
          hover: colors.violet[900]
        },
        ring: rgba(colors.yellow[400], 0.25)
      }
    }
  }
};
var theme10 = { light: light10, dark: dark10 };
var disco_default = theme10;

// src/themes/electric-lemonade.ts
var light11 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.blue[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.lime[400],
        foreground: colors.black
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.orange[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.yellow[50],
          foreground: colors.yellow[950]
        },
        muted: {
          DEFAULT: colors.yellow[100],
          foreground: colors.yellow[800]
        },
        surface: {
          DEFAULT: colors.yellow[200],
          foreground: colors.yellow[950]
        },
        "surface-1": {
          DEFAULT: colors.yellow[300],
          foreground: colors.yellow[950]
        }
      },
      single: {
        foreground: colors.yellow[950],
        border: {
          DEFAULT: rgba(colors.yellow[950], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.yellow[50]
        },
        ring: rgba(colors.blue[600], 0.2)
      }
    }
  }
};
var dark11 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.blue[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.lime[400],
        foreground: colors.black
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.orange[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.sky[950],
          foreground: colors.sky[50]
        },
        muted: {
          DEFAULT: colors.sky[900],
          foreground: colors.sky[400]
        },
        surface: {
          DEFAULT: colors.sky[800],
          foreground: colors.sky[200]
        },
        "surface-1": {
          DEFAULT: colors.sky[700],
          foreground: colors.sky[100]
        }
      },
      single: {
        foreground: colors.sky[50],
        border: {
          DEFAULT: rgba(colors.sky[50], 0.15)
        },
        input: {
          DEFAULT: colors.sky[950],
          hover: colors.sky[900]
        },
        ring: rgba(colors.blue[400], 0.25)
      }
    }
  }
};
var theme11 = { light: light11, dark: dark11 };
var electric_lemonade_default = theme11;

// src/themes/emerald-amber-forest.ts
var light12 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.emerald[700],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.amber[600],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.amber[50],
          foreground: colors.stone[900]
        },
        // Muted text is the theme's own grey, like its page text. An amber dark enough
        // to read on these fills (amber-700, 4.5:1 here) is a saturated colour close
        // to the accent, not a muted one.
        muted: {
          DEFAULT: colors.amber[100],
          foreground: colors.stone[600]
        },
        surface: {
          DEFAULT: colors.amber[200],
          foreground: colors.amber[900]
        },
        "surface-1": {
          DEFAULT: colors.amber[300],
          foreground: colors.amber[900]
        }
      },
      single: {
        foreground: colors.stone[900],
        border: {
          DEFAULT: rgba(colors.stone[900], 0.15)
        },
        input: {
          DEFAULT: colors.amber[50],
          hover: colors.stone[100]
        },
        ring: rgba(colors.emerald[700], 0.2)
      }
    }
  }
};
var dark12 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.stone[900],
          foreground: colors.stone[50]
        },
        muted: {
          DEFAULT: colors.stone[800],
          foreground: colors.stone[400]
        },
        surface: {
          DEFAULT: colors.stone[700],
          foreground: colors.stone[300]
        },
        "surface-1": {
          DEFAULT: colors.stone[600],
          foreground: colors.stone[200]
        }
      },
      single: {
        foreground: colors.stone[50],
        border: {
          DEFAULT: rgba(colors.stone[50], 0.15)
        },
        input: {
          DEFAULT: colors.stone[900],
          hover: colors.stone[800]
        },
        ring: rgba(colors.emerald[500], 0.25)
      }
    }
  }
};
var theme12 = { light: light12, dark: dark12 };
var emerald_amber_forest_default = theme12;

// src/themes/emerald-pink.ts
var light13 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.pink[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.pink[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.stone[900]
        },
        muted: {
          DEFAULT: colors.stone[100],
          foreground: colors.stone[600]
        },
        surface: {
          DEFAULT: colors.stone[200],
          foreground: colors.stone[900]
        },
        "surface-1": {
          DEFAULT: colors.stone[300],
          foreground: colors.stone[900]
        }
      },
      single: {
        foreground: colors.stone[900],
        border: {
          DEFAULT: rgba(colors.stone[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.stone[50]
        },
        ring: rgba(colors.emerald[600], 0.2)
      }
    }
  }
};
var dark13 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.pink[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.pink[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.stone[900],
          foreground: colors.stone[50]
        },
        muted: {
          DEFAULT: colors.stone[800],
          foreground: colors.stone[400]
        },
        surface: {
          DEFAULT: colors.stone[700],
          foreground: colors.stone[300]
        },
        "surface-1": {
          DEFAULT: colors.stone[600],
          foreground: colors.stone[200]
        }
      },
      single: {
        foreground: colors.stone[50],
        border: {
          DEFAULT: rgba(colors.stone[50], 0.15)
        },
        input: {
          DEFAULT: colors.stone[900],
          hover: colors.stone[800]
        },
        ring: rgba(colors.emerald[400], 0.25)
      }
    }
  }
};
var theme13 = { light: light13, dark: dark13 };
var emerald_pink_default = theme13;

// src/themes/fuchsia-emerald.ts
var light14 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.fuchsia[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.emerald[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.fuchsia[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.neutral[900]
        },
        muted: {
          DEFAULT: colors.neutral[100],
          foreground: colors.neutral[600]
        },
        surface: {
          DEFAULT: colors.neutral[200],
          foreground: colors.neutral[900]
        },
        "surface-1": {
          DEFAULT: colors.neutral[300],
          foreground: colors.neutral[900]
        }
      },
      single: {
        foreground: colors.neutral[900],
        border: {
          DEFAULT: rgba(colors.neutral[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.neutral[50]
        },
        ring: rgba(colors.fuchsia[600], 0.2)
      }
    }
  }
};
var dark14 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.fuchsia[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.fuchsia[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.neutral[900],
          foreground: colors.neutral[50]
        },
        muted: {
          DEFAULT: colors.neutral[800],
          foreground: colors.neutral[400]
        },
        surface: {
          DEFAULT: colors.neutral[700],
          foreground: colors.neutral[300]
        },
        "surface-1": {
          DEFAULT: colors.neutral[600],
          foreground: colors.neutral[200]
        }
      },
      single: {
        foreground: colors.neutral[50],
        border: {
          DEFAULT: rgba(colors.neutral[50], 0.15)
        },
        input: {
          DEFAULT: colors.neutral[900],
          hover: colors.neutral[800]
        },
        ring: rgba(colors.fuchsia[400], 0.25)
      }
    }
  }
};
var theme14 = { light: light14, dark: dark14 };
var fuchsia_emerald_default = theme14;

// src/themes/gray.ts
var theme15 = {
  light: {
    colors: {
      intent: {
        primary: { DEFAULT: colors.gray[800], foreground: colors.white },
        // gray-800, white
        accent: { DEFAULT: colors.gray[500], foreground: colors.white },
        // gray-500, white
        destructive: { DEFAULT: colors.gray[500], foreground: colors.white },
        // gray-500, white
        warning: { DEFAULT: colors.gray[400], foreground: colors.black },
        // gray-400, black
        success: { DEFAULT: colors.gray[500], foreground: colors.white },
        // gray-500, white
        info: { DEFAULT: colors.gray[500], foreground: colors.white }
        // gray-500, white
      },
      role: {
        paired: {
          background: {
            DEFAULT: colors.gray[50],
            foreground: colors.gray[900]
          },
          // gray-50, gray-900
          muted: { DEFAULT: colors.gray[100], foreground: colors.gray[600] },
          // gray-100, gray-600
          surface: { DEFAULT: colors.gray[200], foreground: colors.gray[900] },
          // gray-200, gray-900
          "surface-1": {
            DEFAULT: colors.gray[300],
            foreground: colors.gray[900]
          }
          // gray-300, gray-900
        },
        single: {
          foreground: colors.gray[900],
          // gray-900
          border: { DEFAULT: rgba(colors.gray[900], 0.15) },
          input: { DEFAULT: colors.gray[50], hover: colors.gray[100] },
          // gray-50, gray-100
          ring: rgba(colors.gray[800], 0.2)
          // gray-800
        }
      }
    }
  },
  dark: {
    colors: {
      intent: {
        primary: { DEFAULT: colors.gray[200], foreground: colors.black },
        // gray-200, black
        accent: { DEFAULT: colors.gray[500], foreground: colors.white },
        // gray-500, white
        destructive: { DEFAULT: colors.gray[500], foreground: colors.white },
        // gray-500, white
        warning: { DEFAULT: colors.gray[400], foreground: colors.black },
        // gray-400, black
        success: { DEFAULT: colors.gray[500], foreground: colors.white },
        // gray-500, white
        info: { DEFAULT: colors.gray[500], foreground: colors.white }
        // gray-500, white
      },
      role: {
        paired: {
          background: {
            DEFAULT: colors.gray[900],
            foreground: colors.gray[50]
          },
          // gray-900, gray-50
          muted: { DEFAULT: colors.gray[800], foreground: colors.gray[400] },
          // gray-800, gray-400
          surface: { DEFAULT: colors.gray[700], foreground: colors.gray[300] },
          // gray-700, gray-300
          "surface-1": {
            DEFAULT: colors.gray[600],
            foreground: colors.gray[200]
          }
          // gray-600, gray-200
        },
        single: {
          foreground: colors.gray[50],
          // gray-50
          border: { DEFAULT: rgba(colors.gray[50], 0.15) },
          input: { DEFAULT: colors.gray[900], hover: colors.gray[800] },
          // gray-900, gray-800
          ring: rgba(colors.gray[200], 0.25)
          // gray-200
        }
      }
    }
  }
};
var gray_default = theme15;

// src/themes/hummingbird.ts
var pink = "#f6329b";
var mint = "#5deab5";
var light15 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: pink,
        foreground: colors.white
      },
      accent: {
        DEFAULT: mint,
        foreground: colors.emerald[950]
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.teal[50],
          foreground: colors.teal[950]
        },
        muted: {
          DEFAULT: colors.teal[100],
          foreground: colors.teal[800]
        },
        surface: {
          DEFAULT: colors.teal[200],
          foreground: colors.teal[950]
        },
        "surface-1": {
          DEFAULT: colors.teal[300],
          foreground: colors.teal[950]
        }
      },
      single: {
        foreground: colors.teal[950],
        border: {
          DEFAULT: rgba(colors.teal[950], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.teal[50]
        },
        ring: rgba(pink, 0.2)
      }
    }
  }
};
var dark15 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: pink,
        foreground: colors.white
      },
      accent: {
        DEFAULT: mint,
        foreground: colors.emerald[950]
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.teal[950],
          foreground: colors.teal[50]
        },
        muted: {
          DEFAULT: colors.teal[900],
          foreground: colors.teal[400]
        },
        surface: {
          DEFAULT: colors.teal[800],
          foreground: colors.teal[200]
        },
        "surface-1": {
          DEFAULT: colors.teal[700],
          foreground: colors.teal[100]
        }
      },
      single: {
        foreground: colors.teal[50],
        border: {
          DEFAULT: rgba(colors.teal[50], 0.15)
        },
        input: {
          DEFAULT: colors.teal[950],
          hover: colors.teal[900]
        },
        ring: rgba(pink, 0.25)
      }
    }
  }
};
var theme16 = { light: light15, dark: dark15 };
var hummingbird_default = theme16;

// src/themes/indigo-amber.ts
var light16 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.indigo[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      destructive: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.neutral[900]
        },
        muted: {
          DEFAULT: colors.neutral[100],
          foreground: colors.neutral[600]
        },
        surface: {
          DEFAULT: colors.neutral[200],
          foreground: colors.neutral[900]
        },
        "surface-1": {
          DEFAULT: colors.neutral[300],
          foreground: colors.neutral[900]
        }
      },
      single: {
        foreground: colors.neutral[900],
        border: {
          DEFAULT: rgba(colors.neutral[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.neutral[50]
        },
        ring: rgba(colors.indigo[600], 0.2)
      }
    }
  }
};
var dark16 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.indigo[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      destructive: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.neutral[900],
          foreground: colors.neutral[50]
        },
        muted: {
          DEFAULT: colors.neutral[800],
          foreground: colors.neutral[400]
        },
        surface: {
          DEFAULT: colors.neutral[700],
          foreground: colors.neutral[300]
        },
        "surface-1": {
          DEFAULT: colors.neutral[600],
          foreground: colors.neutral[200]
        }
      },
      single: {
        foreground: colors.neutral[50],
        border: {
          DEFAULT: rgba(colors.neutral[50], 0.15)
        },
        input: {
          DEFAULT: colors.neutral[900],
          hover: colors.neutral[800]
        },
        ring: rgba(colors.indigo[400], 0.25)
      }
    }
  }
};
var theme17 = { light: light16, dark: dark16 };
var indigo_amber_default = theme17;

// src/themes/lime-fuchsia-neon.ts
var light17 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.lime[600],
        foreground: colors.black
      },
      accent: {
        DEFAULT: colors.fuchsia[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.yellow[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.lime[600],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.zinc[100],
          foreground: colors.zinc[900]
        },
        muted: {
          DEFAULT: colors.zinc[200],
          foreground: colors.zinc[700]
        },
        surface: {
          DEFAULT: colors.zinc[300],
          foreground: colors.zinc[900]
        },
        "surface-1": {
          DEFAULT: colors.zinc[400],
          foreground: colors.zinc[900]
        }
      },
      single: {
        foreground: colors.zinc[900],
        border: {
          DEFAULT: rgba(colors.zinc[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.zinc[100]
        },
        ring: rgba(colors.lime[500], 0.25)
      }
    }
  }
};
var dark17 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.lime[400],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.fuchsia[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.yellow[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.lime[400],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[400],
        foreground: colors.black
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.zinc[950],
          foreground: colors.neutral[50]
        },
        muted: {
          DEFAULT: colors.zinc[900],
          foreground: colors.zinc[500]
        },
        surface: {
          DEFAULT: colors.zinc[800],
          foreground: colors.zinc[400]
        },
        "surface-1": {
          DEFAULT: colors.zinc[700],
          foreground: colors.zinc[300]
        }
      },
      single: {
        foreground: colors.neutral[50],
        border: {
          DEFAULT: rgba(colors.neutral[50], 0.15)
        },
        input: {
          DEFAULT: colors.zinc[950],
          hover: colors.zinc[900]
        },
        ring: rgba(colors.lime[400], 0.3)
      }
    }
  }
};
var theme18 = { light: light17, dark: dark17 };
var lime_fuchsia_neon_default = theme18;

// src/themes/mauve.ts
var theme19 = {
  light: {
    colors: {
      intent: {
        primary: { DEFAULT: colors.mauve[800], foreground: colors.white },
        accent: { DEFAULT: colors.mauve[500], foreground: colors.white },
        destructive: { DEFAULT: colors.mauve[500], foreground: colors.white },
        warning: { DEFAULT: colors.mauve[400], foreground: colors.black },
        success: { DEFAULT: colors.mauve[500], foreground: colors.white },
        info: { DEFAULT: colors.mauve[500], foreground: colors.white }
      },
      role: {
        paired: {
          background: {
            DEFAULT: colors.mauve[50],
            foreground: colors.mauve[900]
          },
          muted: { DEFAULT: colors.mauve[100], foreground: colors.mauve[600] },
          surface: {
            DEFAULT: colors.mauve[200],
            foreground: colors.mauve[900]
          },
          "surface-1": {
            DEFAULT: colors.mauve[300],
            foreground: colors.mauve[900]
          }
        },
        single: {
          foreground: colors.mauve[900],
          border: { DEFAULT: rgba(colors.mauve[900], 0.15) },
          input: { DEFAULT: colors.mauve[50], hover: colors.mauve[100] },
          ring: rgba(colors.mauve[800], 0.2)
        }
      }
    }
  },
  dark: {
    colors: {
      intent: {
        primary: { DEFAULT: colors.mauve[200], foreground: colors.black },
        accent: { DEFAULT: colors.mauve[500], foreground: colors.white },
        destructive: { DEFAULT: colors.mauve[500], foreground: colors.white },
        warning: { DEFAULT: colors.mauve[400], foreground: colors.black },
        success: { DEFAULT: colors.mauve[500], foreground: colors.white },
        info: { DEFAULT: colors.mauve[500], foreground: colors.white }
      },
      role: {
        paired: {
          background: {
            DEFAULT: colors.mauve[900],
            foreground: colors.mauve[50]
          },
          muted: { DEFAULT: colors.mauve[800], foreground: colors.mauve[400] },
          surface: {
            DEFAULT: colors.mauve[700],
            foreground: colors.mauve[300]
          },
          "surface-1": {
            DEFAULT: colors.mauve[600],
            foreground: colors.mauve[200]
          }
        },
        single: {
          foreground: colors.mauve[50],
          border: { DEFAULT: rgba(colors.mauve[50], 0.15) },
          input: { DEFAULT: colors.mauve[900], hover: colors.mauve[800] },
          ring: rgba(colors.mauve[200], 0.25)
        }
      }
    }
  }
};
var mauve_default = theme19;

// src/themes/mauve-lime-electric.ts
var light18 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.lime[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.fuchsia[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.yellow[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.lime[600],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.mauve[100],
          foreground: colors.mauve[900]
        },
        muted: {
          DEFAULT: colors.mauve[200],
          foreground: colors.mauve[700]
        },
        surface: {
          DEFAULT: colors.mauve[300],
          foreground: colors.mauve[900]
        },
        "surface-1": {
          DEFAULT: colors.mauve[400],
          foreground: colors.mauve[900]
        }
      },
      single: {
        foreground: colors.mauve[900],
        border: {
          DEFAULT: rgba(colors.mauve[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.mauve[100]
        },
        ring: rgba(colors.lime[500], 0.25)
      }
    }
  }
};
var dark18 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.lime[400],
        foreground: colors.black
      },
      accent: {
        DEFAULT: colors.fuchsia[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.yellow[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.lime[400],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[400],
        foreground: colors.black
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.mauve[950],
          foreground: colors.mauve[50]
        },
        muted: {
          DEFAULT: colors.mauve[900],
          foreground: colors.mauve[500]
        },
        surface: {
          DEFAULT: colors.mauve[800],
          foreground: colors.mauve[400]
        },
        "surface-1": {
          DEFAULT: colors.mauve[700],
          foreground: colors.mauve[300]
        }
      },
      single: {
        foreground: colors.mauve[50],
        border: {
          DEFAULT: rgba(colors.mauve[50], 0.15)
        },
        input: {
          DEFAULT: colors.mauve[950],
          hover: colors.mauve[900]
        },
        ring: rgba(colors.lime[400], 0.3)
      }
    }
  }
};
var theme20 = { light: light18, dark: dark18 };
var mauve_lime_electric_default = theme20;

// src/themes/mauve-teal.ts
var light19 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.mauve[700],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.teal[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.mauve[50],
          foreground: colors.mauve[900]
        },
        muted: {
          DEFAULT: colors.mauve[100],
          foreground: colors.mauve[600]
        },
        surface: {
          DEFAULT: colors.mauve[200],
          foreground: colors.mauve[900]
        },
        "surface-1": {
          DEFAULT: colors.mauve[300],
          foreground: colors.mauve[900]
        }
      },
      single: {
        foreground: colors.mauve[900],
        border: {
          DEFAULT: rgba(colors.mauve[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.mauve[50]
        },
        ring: rgba(colors.mauve[700], 0.2)
      }
    }
  }
};
var dark19 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.mauve[400],
        foreground: colors.black
      },
      accent: {
        DEFAULT: colors.teal[600],
        foreground: colors.black
      },
      destructive: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.mauve[900],
          foreground: colors.mauve[50]
        },
        muted: {
          DEFAULT: colors.mauve[800],
          foreground: colors.mauve[400]
        },
        surface: {
          DEFAULT: colors.mauve[700],
          foreground: colors.mauve[300]
        },
        "surface-1": {
          DEFAULT: colors.mauve[600],
          foreground: colors.mauve[200]
        }
      },
      single: {
        foreground: colors.mauve[50],
        border: {
          DEFAULT: rgba(colors.mauve[50], 0.15)
        },
        input: {
          DEFAULT: colors.mauve[900],
          hover: colors.mauve[800]
        },
        ring: rgba(colors.mauve[400], 0.25)
      }
    }
  }
};
var theme21 = { light: light19, dark: dark19 };
var mauve_teal_default = theme21;

// src/themes/mint-graphite.ts
var pine = "#2f7d5b";
var mint2 = "#4fb287";
var butter = "#fadf93";
var paper = {
  50: "#eef5f0",
  100: "#e4eee8",
  200: "#d7e5dc",
  300: "#c6d9ce",
  500: "#6b7f74",
  600: "#4c5c53",
  // added for muted text at 4.5:1 on every layer
  900: "#17211c"
};
var graphite = {
  50: "#f4f5f5",
  200: "#dcdedd",
  300: "#c0c4c2",
  400: "#9aa09d",
  600: "#4a4f4d",
  700: "#383c3b",
  800: "#262a29",
  900: "#17191a"
};
var light20 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: pine,
        foreground: colors.white
      },
      accent: {
        DEFAULT: butter,
        foreground: paper[900]
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: paper[50],
          foreground: paper[900]
        },
        muted: {
          DEFAULT: paper[100],
          foreground: paper[600]
        },
        surface: {
          DEFAULT: paper[200],
          foreground: paper[900]
        },
        "surface-1": {
          DEFAULT: paper[300],
          foreground: paper[900]
        }
      },
      single: {
        foreground: paper[900],
        border: {
          DEFAULT: rgba(paper[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: paper[50]
        },
        ring: rgba(pine, 0.2)
      }
    }
  }
};
var dark20 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: mint2,
        foreground: graphite[900]
      },
      accent: {
        DEFAULT: butter,
        foreground: graphite[900]
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: graphite[900],
          foreground: graphite[50]
        },
        muted: {
          DEFAULT: graphite[800],
          foreground: graphite[400]
        },
        surface: {
          DEFAULT: graphite[700],
          foreground: graphite[300]
        },
        "surface-1": {
          DEFAULT: graphite[600],
          foreground: graphite[200]
        }
      },
      single: {
        foreground: graphite[50],
        border: {
          DEFAULT: rgba(graphite[50], 0.15)
        },
        input: {
          DEFAULT: graphite[900],
          hover: graphite[800]
        },
        ring: rgba(mint2, 0.25)
      }
    }
  }
};
var theme22 = { light: light20, dark: dark20 };
var mint_graphite_default = theme22;

// src/themes/mist.ts
var theme23 = {
  light: {
    colors: {
      intent: {
        primary: { DEFAULT: colors.mist[800], foreground: colors.white },
        accent: { DEFAULT: colors.mist[500], foreground: colors.white },
        destructive: { DEFAULT: colors.mist[500], foreground: colors.white },
        warning: { DEFAULT: colors.mist[400], foreground: colors.black },
        success: { DEFAULT: colors.mist[500], foreground: colors.white },
        info: { DEFAULT: colors.mist[500], foreground: colors.white }
      },
      role: {
        paired: {
          background: {
            DEFAULT: colors.mist[50],
            foreground: colors.mist[900]
          },
          muted: { DEFAULT: colors.mist[100], foreground: colors.mist[600] },
          surface: {
            DEFAULT: colors.mist[200],
            foreground: colors.mist[900]
          },
          "surface-1": {
            DEFAULT: colors.mist[300],
            foreground: colors.mist[900]
          }
        },
        single: {
          foreground: colors.mist[900],
          border: { DEFAULT: rgba(colors.mist[900], 0.15) },
          input: { DEFAULT: colors.mist[50], hover: colors.mist[100] },
          ring: rgba(colors.mist[800], 0.2)
        }
      }
    }
  },
  dark: {
    colors: {
      intent: {
        primary: { DEFAULT: colors.mist[200], foreground: colors.black },
        accent: { DEFAULT: colors.mist[500], foreground: colors.white },
        destructive: { DEFAULT: colors.mist[500], foreground: colors.white },
        warning: { DEFAULT: colors.mist[400], foreground: colors.black },
        success: { DEFAULT: colors.mist[500], foreground: colors.white },
        info: { DEFAULT: colors.mist[500], foreground: colors.white }
      },
      role: {
        paired: {
          background: {
            DEFAULT: colors.mist[900],
            foreground: colors.mist[50]
          },
          muted: { DEFAULT: colors.mist[800], foreground: colors.mist[400] },
          surface: {
            DEFAULT: colors.mist[700],
            foreground: colors.mist[300]
          },
          "surface-1": {
            DEFAULT: colors.mist[600],
            foreground: colors.mist[200]
          }
        },
        single: {
          foreground: colors.mist[50],
          border: { DEFAULT: rgba(colors.mist[50], 0.15) },
          input: { DEFAULT: colors.mist[900], hover: colors.mist[800] },
          ring: rgba(colors.mist[200], 0.25)
        }
      }
    }
  }
};
var mist_default = theme23;

// src/themes/mist-indigo-fjord.ts
var light21 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.indigo[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.sky[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.mist[50],
          foreground: colors.mist[900]
        },
        muted: {
          DEFAULT: colors.mist[100],
          foreground: colors.mist[600]
        },
        surface: {
          DEFAULT: colors.mist[200],
          foreground: colors.mist[900]
        },
        "surface-1": {
          DEFAULT: colors.mist[300],
          foreground: colors.mist[900]
        }
      },
      single: {
        foreground: colors.mist[900],
        border: {
          DEFAULT: rgba(colors.mist[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.mist[50]
        },
        ring: rgba(colors.indigo[600], 0.2)
      }
    }
  }
};
var dark21 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.indigo[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.sky[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.mist[900],
          foreground: colors.mist[50]
        },
        muted: {
          DEFAULT: colors.mist[800],
          foreground: colors.mist[400]
        },
        surface: {
          DEFAULT: colors.mist[700],
          foreground: colors.mist[300]
        },
        "surface-1": {
          DEFAULT: colors.mist[600],
          foreground: colors.mist[200]
        }
      },
      single: {
        foreground: colors.mist[50],
        border: {
          DEFAULT: rgba(colors.mist[50], 0.15)
        },
        input: {
          DEFAULT: colors.mist[900],
          hover: colors.mist[800]
        },
        ring: rgba(colors.indigo[400], 0.25)
      }
    }
  }
};
var theme24 = { light: light21, dark: dark21 };
var mist_indigo_fjord_default = theme24;

// src/themes/mist-violet-aurora.ts
var light22 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.violet[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.cyan[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.mist[50],
          foreground: colors.mist[900]
        },
        muted: {
          DEFAULT: colors.mist[100],
          foreground: colors.mist[600]
        },
        surface: {
          DEFAULT: colors.mist[200],
          foreground: colors.mist[900]
        },
        "surface-1": {
          DEFAULT: colors.mist[300],
          foreground: colors.mist[900]
        }
      },
      single: {
        foreground: colors.mist[900],
        border: {
          DEFAULT: rgba(colors.mist[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.mist[50]
        },
        ring: rgba(colors.violet[500], 0.2)
      }
    }
  }
};
var dark22 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.violet[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.cyan[500],
        foreground: colors.black
      },
      destructive: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.mist[950],
          foreground: colors.mist[50]
        },
        muted: {
          DEFAULT: colors.mist[900],
          foreground: colors.mist[500]
        },
        surface: {
          DEFAULT: colors.mist[800],
          foreground: colors.mist[400]
        },
        "surface-1": {
          DEFAULT: colors.mist[700],
          foreground: colors.mist[300]
        }
      },
      single: {
        foreground: colors.mist[50],
        border: {
          DEFAULT: rgba(colors.mist[50], 0.15)
        },
        input: {
          DEFAULT: colors.mist[950],
          hover: colors.mist[900]
        },
        ring: rgba(colors.violet[400], 0.25)
      }
    }
  }
};
var theme25 = { light: light22, dark: dark22 };
var mist_violet_aurora_default = theme25;

// src/themes/monokai-cyan.ts
var light23 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.cyan[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.violet[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.stone[50],
          foreground: colors.stone[900]
        },
        muted: {
          DEFAULT: colors.stone[100],
          foreground: colors.stone[600]
        },
        surface: {
          DEFAULT: colors.stone[200],
          foreground: colors.stone[900]
        },
        "surface-1": {
          DEFAULT: colors.stone[300],
          foreground: colors.stone[900]
        }
      },
      single: {
        foreground: colors.stone[900],
        border: {
          DEFAULT: rgba(colors.stone[900], 0.15)
        },
        input: {
          DEFAULT: colors.stone[50],
          hover: colors.stone[100]
        },
        ring: rgba(colors.cyan[600], 0.2)
      }
    }
  }
};
var dark23 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.cyan[400],
        foreground: colors.black
      },
      accent: {
        DEFAULT: colors.violet[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.stone[900],
          foreground: colors.stone[50]
        },
        muted: {
          DEFAULT: colors.stone[800],
          foreground: colors.stone[400]
        },
        surface: {
          DEFAULT: colors.stone[700],
          foreground: colors.stone[300]
        },
        "surface-1": {
          DEFAULT: colors.stone[600],
          foreground: colors.stone[200]
        }
      },
      single: {
        foreground: colors.stone[50],
        border: {
          DEFAULT: rgba(colors.stone[50], 0.15)
        },
        input: {
          DEFAULT: colors.stone[900],
          hover: colors.stone[800]
        },
        ring: rgba(colors.cyan[400], 0.25)
      }
    }
  }
};
var theme26 = { light: light23, dark: dark23 };
var monokai_cyan_default = theme26;

// src/themes/monokai-green.ts
var light24 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.lime[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.orange[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.stone[50],
          foreground: colors.stone[900]
        },
        muted: {
          DEFAULT: colors.stone[100],
          foreground: colors.stone[600]
        },
        surface: {
          DEFAULT: colors.stone[200],
          foreground: colors.stone[900]
        },
        "surface-1": {
          DEFAULT: colors.stone[300],
          foreground: colors.stone[900]
        }
      },
      single: {
        foreground: colors.stone[900],
        border: {
          DEFAULT: rgba(colors.stone[900], 0.15)
        },
        input: {
          DEFAULT: colors.stone[50],
          hover: colors.stone[100]
        },
        ring: rgba(colors.lime[600], 0.2)
      }
    }
  }
};
var dark24 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.lime[400],
        foreground: colors.black
      },
      accent: {
        DEFAULT: colors.orange[400],
        foreground: colors.black
      },
      destructive: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.stone[900],
          foreground: colors.stone[50]
        },
        muted: {
          DEFAULT: colors.stone[800],
          foreground: colors.stone[400]
        },
        surface: {
          DEFAULT: colors.stone[700],
          foreground: colors.stone[300]
        },
        "surface-1": {
          DEFAULT: colors.stone[600],
          foreground: colors.stone[200]
        }
      },
      single: {
        foreground: colors.stone[50],
        border: {
          DEFAULT: rgba(colors.stone[50], 0.15)
        },
        input: {
          DEFAULT: colors.stone[900],
          hover: colors.stone[800]
        },
        ring: rgba(colors.lime[400], 0.25)
      }
    }
  }
};
var theme27 = { light: light24, dark: dark24 };
var monokai_green_default = theme27;

// src/themes/monokai-pink.ts
var light25 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.violet[400],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.stone[50],
          foreground: colors.stone[900]
        },
        muted: {
          DEFAULT: colors.stone[100],
          foreground: colors.stone[600]
        },
        surface: {
          DEFAULT: colors.stone[200],
          foreground: colors.stone[900]
        },
        "surface-1": {
          DEFAULT: colors.stone[300],
          foreground: colors.stone[900]
        }
      },
      single: {
        foreground: colors.stone[900],
        border: {
          DEFAULT: rgba(colors.stone[900], 0.15)
        },
        input: {
          DEFAULT: colors.stone[50],
          hover: colors.stone[100]
        },
        ring: rgba(colors.rose[500], 0.2)
      }
    }
  }
};
var dark25 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.violet[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.stone[900],
          foreground: colors.stone[50]
        },
        muted: {
          DEFAULT: colors.stone[800],
          foreground: colors.stone[400]
        },
        surface: {
          DEFAULT: colors.stone[700],
          foreground: colors.stone[300]
        },
        "surface-1": {
          DEFAULT: colors.stone[600],
          foreground: colors.stone[200]
        }
      },
      single: {
        foreground: colors.stone[50],
        border: {
          DEFAULT: rgba(colors.stone[50], 0.15)
        },
        input: {
          DEFAULT: colors.stone[900],
          hover: colors.stone[800]
        },
        ring: rgba(colors.rose[500], 0.25)
      }
    }
  }
};
var theme28 = { light: light25, dark: dark25 };
var monokai_pink_default = theme28;

// src/themes/nebula.ts
var light26 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.fuchsia[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.cyan[400],
        foreground: colors.cyan[950]
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.violet[50],
          foreground: colors.violet[950]
        },
        muted: {
          DEFAULT: colors.violet[100],
          foreground: colors.violet[800]
        },
        surface: {
          DEFAULT: colors.violet[200],
          foreground: colors.violet[950]
        },
        "surface-1": {
          DEFAULT: colors.violet[300],
          foreground: colors.violet[950]
        }
      },
      single: {
        foreground: colors.violet[950],
        border: {
          DEFAULT: rgba(colors.violet[950], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.violet[50]
        },
        ring: rgba(colors.fuchsia[600], 0.2)
      }
    }
  }
};
var dark26 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.fuchsia[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.cyan[400],
        foreground: colors.cyan[950]
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.indigo[950],
          foreground: colors.indigo[50]
        },
        muted: {
          DEFAULT: colors.indigo[900],
          foreground: colors.indigo[300]
        },
        surface: {
          DEFAULT: colors.indigo[800],
          foreground: colors.indigo[200]
        },
        "surface-1": {
          DEFAULT: colors.indigo[700],
          foreground: colors.indigo[100]
        }
      },
      single: {
        foreground: colors.indigo[50],
        border: {
          DEFAULT: rgba(colors.indigo[50], 0.15)
        },
        input: {
          DEFAULT: colors.indigo[950],
          hover: colors.indigo[900]
        },
        ring: rgba(colors.fuchsia[400], 0.25)
      }
    }
  }
};
var theme29 = { light: light26, dark: dark26 };
var nebula_default = theme29;

// src/themes/night-candy.ts
var lime = colors.lime[300];
var limeDeep = colors.lime[500];
var candy = "#f2749f";
var night = {
  50: "#f6f5fb",
  200: "#d9d7e6",
  300: "#b6b3cd",
  400: "#8b87ad",
  600: "#33304f",
  700: "#262340",
  800: "#1c1a35",
  900: "#14122a"
};
var dawn = {
  50: "#f8f7fd",
  100: "#f0eefa",
  200: "#e5e2f3",
  300: "#d4d0e9",
  500: "#6d6989",
  600: "#595675",
  // added for muted text at 4.5:1 on every layer
  900: "#14122a"
};
var light27 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: limeDeep,
        foreground: colors.black
      },
      accent: {
        DEFAULT: candy,
        foreground: dawn[900]
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue11[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: dawn[50],
          foreground: dawn[900]
        },
        muted: {
          DEFAULT: dawn[100],
          foreground: dawn[600]
        },
        surface: {
          DEFAULT: dawn[200],
          foreground: dawn[900]
        },
        "surface-1": {
          DEFAULT: dawn[300],
          foreground: dawn[900]
        }
      },
      single: {
        foreground: dawn[900],
        border: {
          DEFAULT: rgba(dawn[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: dawn[50]
        },
        ring: rgba(limeDeep, 0.25)
      }
    }
  }
};
var dark27 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: lime,
        foreground: night[900]
      },
      accent: {
        DEFAULT: candy,
        foreground: night[900]
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue11[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: night[900],
          foreground: night[50]
        },
        muted: {
          DEFAULT: night[800],
          foreground: night[400]
        },
        surface: {
          DEFAULT: night[700],
          foreground: night[300]
        },
        "surface-1": {
          DEFAULT: night[600],
          foreground: night[200]
        }
      },
      single: {
        foreground: night[50],
        border: {
          DEFAULT: rgba(night[50], 0.15)
        },
        input: {
          DEFAULT: night[900],
          hover: night[800]
        },
        ring: rgba(lime, 0.25)
      }
    }
  }
};
var theme30 = { light: light27, dark: dark27 };
var night_candy_default = theme30;

// src/themes/old-glory.ts
var light28 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.indigo[900],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue11[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.slate[900]
        },
        muted: {
          DEFAULT: colors.slate[100],
          foreground: colors.slate[600]
        },
        surface: {
          DEFAULT: colors.slate[200],
          foreground: colors.slate[900]
        },
        "surface-1": {
          DEFAULT: colors.slate[300],
          foreground: colors.slate[900]
        }
      },
      single: {
        foreground: colors.slate[900],
        border: {
          DEFAULT: rgba(colors.slate[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.slate[50]
        },
        ring: rgba(colors.red[600], 0.2)
      }
    }
  }
};
var dark28 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.indigo[800],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue11[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.slate[900],
          foreground: colors.slate[50]
        },
        muted: {
          DEFAULT: colors.slate[800],
          foreground: colors.slate[400]
        },
        surface: {
          DEFAULT: colors.slate[700],
          foreground: colors.slate[300]
        },
        "surface-1": {
          DEFAULT: colors.slate[600],
          foreground: colors.slate[200]
        }
      },
      single: {
        foreground: colors.slate[50],
        border: {
          DEFAULT: rgba(colors.slate[50], 0.15)
        },
        input: {
          DEFAULT: colors.slate[900],
          hover: colors.slate[800]
        },
        ring: rgba(colors.red[400], 0.25)
      }
    }
  }
};
var theme31 = { light: light28, dark: dark28 };
var old_glory_default = theme31;

// src/themes/olive.ts
var theme32 = {
  light: {
    colors: {
      intent: {
        primary: { DEFAULT: colors.olive[800], foreground: colors.white },
        accent: { DEFAULT: colors.olive[500], foreground: colors.white },
        destructive: { DEFAULT: colors.olive[500], foreground: colors.white },
        warning: { DEFAULT: colors.olive[400], foreground: colors.black },
        success: { DEFAULT: colors.olive[500], foreground: colors.white },
        info: { DEFAULT: colors.olive[500], foreground: colors.white }
      },
      role: {
        paired: {
          background: {
            DEFAULT: colors.olive[50],
            foreground: colors.olive[900]
          },
          muted: { DEFAULT: colors.olive[100], foreground: colors.olive[600] },
          surface: {
            DEFAULT: colors.olive[200],
            foreground: colors.olive[900]
          },
          "surface-1": {
            DEFAULT: colors.olive[300],
            foreground: colors.olive[900]
          }
        },
        single: {
          foreground: colors.olive[900],
          border: { DEFAULT: rgba(colors.olive[900], 0.15) },
          input: { DEFAULT: colors.olive[50], hover: colors.olive[100] },
          ring: rgba(colors.olive[800], 0.2)
        }
      }
    }
  },
  dark: {
    colors: {
      intent: {
        primary: { DEFAULT: colors.olive[200], foreground: colors.black },
        accent: { DEFAULT: colors.olive[500], foreground: colors.white },
        destructive: { DEFAULT: colors.olive[500], foreground: colors.white },
        warning: { DEFAULT: colors.olive[400], foreground: colors.black },
        success: { DEFAULT: colors.olive[500], foreground: colors.white },
        info: { DEFAULT: colors.olive[500], foreground: colors.white }
      },
      role: {
        paired: {
          background: {
            DEFAULT: colors.olive[900],
            foreground: colors.olive[50]
          },
          muted: { DEFAULT: colors.olive[800], foreground: colors.olive[400] },
          surface: {
            DEFAULT: colors.olive[700],
            foreground: colors.olive[300]
          },
          "surface-1": {
            DEFAULT: colors.olive[600],
            foreground: colors.olive[200]
          }
        },
        single: {
          foreground: colors.olive[50],
          border: { DEFAULT: rgba(colors.olive[50], 0.15) },
          input: { DEFAULT: colors.olive[900], hover: colors.olive[800] },
          ring: rgba(colors.olive[200], 0.25)
        }
      }
    }
  }
};
var olive_default = theme32;

// src/themes/olive-amber-safari.ts
var light29 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.olive[700],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.amber[600],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.olive[50],
          foreground: colors.olive[900]
        },
        muted: {
          DEFAULT: colors.olive[100],
          foreground: colors.olive[600]
        },
        surface: {
          DEFAULT: colors.olive[200],
          foreground: colors.olive[900]
        },
        "surface-1": {
          DEFAULT: colors.olive[300],
          foreground: colors.olive[900]
        }
      },
      single: {
        foreground: colors.olive[900],
        border: {
          DEFAULT: rgba(colors.olive[900], 0.15)
        },
        input: {
          DEFAULT: colors.olive[50],
          hover: colors.olive[100]
        },
        ring: rgba(colors.olive[700], 0.2)
      }
    }
  }
};
var dark29 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.olive[400],
        foreground: colors.black
      },
      accent: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.olive[900],
          foreground: colors.olive[50]
        },
        muted: {
          DEFAULT: colors.olive[800],
          foreground: colors.olive[400]
        },
        surface: {
          DEFAULT: colors.olive[700],
          foreground: colors.olive[300]
        },
        "surface-1": {
          DEFAULT: colors.olive[600],
          foreground: colors.olive[200]
        }
      },
      single: {
        foreground: colors.olive[50],
        border: {
          DEFAULT: rgba(colors.olive[50], 0.15)
        },
        input: {
          DEFAULT: colors.olive[900],
          hover: colors.olive[800]
        },
        ring: rgba(colors.olive[400], 0.25)
      }
    }
  }
};
var theme33 = { light: light29, dark: dark29 };
var olive_amber_safari_default = theme33;

// src/themes/orange-pink-sunset.ts
var light30 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.orange[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.pink[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.orange[50],
          foreground: colors.stone[900]
        },
        muted: {
          DEFAULT: colors.amber[100],
          foreground: colors.stone[600]
        },
        surface: {
          DEFAULT: colors.amber[200],
          foreground: colors.stone[900]
        },
        "surface-1": {
          DEFAULT: colors.amber[300],
          foreground: colors.stone[900]
        }
      },
      single: {
        foreground: colors.stone[900],
        border: {
          DEFAULT: rgba(colors.stone[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.orange[50]
        },
        ring: rgba(colors.orange[600], 0.2)
      }
    }
  }
};
var dark30 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.orange[500],
        foreground: colors.black
      },
      accent: {
        DEFAULT: colors.pink[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.stone[950],
          foreground: colors.stone[50]
        },
        muted: {
          DEFAULT: colors.stone[900],
          foreground: colors.stone[500]
        },
        surface: {
          DEFAULT: colors.stone[800],
          foreground: colors.stone[400]
        },
        "surface-1": {
          DEFAULT: colors.stone[700],
          foreground: colors.stone[300]
        }
      },
      single: {
        foreground: colors.stone[50],
        border: {
          DEFAULT: rgba(colors.stone[50], 0.15)
        },
        input: {
          DEFAULT: colors.stone[950],
          hover: colors.stone[900]
        },
        ring: rgba(colors.orange[500], 0.25)
      }
    }
  }
};
var theme34 = { light: light30, dark: dark30 };
var orange_pink_sunset_default = theme34;

// src/themes/peacock.ts
var light31 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.fuchsia[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.teal[50],
          foreground: colors.teal[950]
        },
        muted: {
          DEFAULT: colors.teal[100],
          foreground: colors.teal[800]
        },
        surface: {
          DEFAULT: colors.teal[200],
          foreground: colors.teal[950]
        },
        "surface-1": {
          DEFAULT: colors.teal[300],
          foreground: colors.teal[950]
        }
      },
      single: {
        foreground: colors.teal[950],
        border: {
          DEFAULT: rgba(colors.teal[950], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.teal[50]
        },
        ring: rgba(colors.teal[600], 0.2)
      }
    }
  }
};
var dark31 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.fuchsia[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.teal[950],
          foreground: colors.teal[50]
        },
        muted: {
          DEFAULT: colors.teal[900],
          foreground: colors.teal[400]
        },
        surface: {
          DEFAULT: colors.teal[800],
          foreground: colors.teal[200]
        },
        "surface-1": {
          DEFAULT: colors.teal[700],
          foreground: colors.teal[100]
        }
      },
      single: {
        foreground: colors.teal[50],
        border: {
          DEFAULT: rgba(colors.teal[50], 0.15)
        },
        input: {
          DEFAULT: colors.teal[950],
          hover: colors.teal[900]
        },
        ring: rgba(colors.teal[400], 0.25)
      }
    }
  }
};
var theme35 = { light: light31, dark: dark31 };
var peacock_default = theme35;

// src/themes/pink-emerald.ts
var light32 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.pink[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.emerald[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.pink[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.stone[900]
        },
        muted: {
          DEFAULT: colors.stone[100],
          foreground: colors.stone[600]
        },
        surface: {
          DEFAULT: colors.stone[200],
          foreground: colors.stone[900]
        },
        "surface-1": {
          DEFAULT: colors.stone[300],
          foreground: colors.stone[900]
        }
      },
      single: {
        foreground: colors.stone[900],
        border: {
          DEFAULT: rgba(colors.stone[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.stone[50]
        },
        ring: rgba(colors.pink[600], 0.2)
      }
    }
  }
};
var dark32 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.pink[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.emerald[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.pink[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.stone[900],
          foreground: colors.stone[50]
        },
        muted: {
          DEFAULT: colors.stone[800],
          foreground: colors.stone[400]
        },
        surface: {
          DEFAULT: colors.stone[700],
          foreground: colors.stone[300]
        },
        "surface-1": {
          DEFAULT: colors.stone[600],
          foreground: colors.stone[200]
        }
      },
      single: {
        foreground: colors.stone[50],
        border: {
          DEFAULT: rgba(colors.stone[50], 0.15)
        },
        input: {
          DEFAULT: colors.stone[900],
          hover: colors.stone[800]
        },
        ring: rgba(colors.pink[400], 0.25)
      }
    }
  }
};
var theme36 = { light: light32, dark: dark32 };
var pink_emerald_default = theme36;

// src/themes/pink-teal.ts
var light33 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.pink[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.pink[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.stone[900]
        },
        muted: {
          DEFAULT: colors.stone[100],
          foreground: colors.stone[600]
        },
        surface: {
          DEFAULT: colors.stone[200],
          foreground: colors.stone[900]
        },
        "surface-1": {
          DEFAULT: colors.stone[300],
          foreground: colors.stone[900]
        }
      },
      single: {
        foreground: colors.stone[900],
        border: {
          DEFAULT: rgba(colors.stone[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.stone[50]
        },
        ring: rgba(colors.pink[600], 0.2)
      }
    }
  }
};
var dark33 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.pink[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.pink[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.stone[900],
          foreground: colors.stone[50]
        },
        muted: {
          DEFAULT: colors.stone[800],
          foreground: colors.stone[400]
        },
        surface: {
          DEFAULT: colors.stone[700],
          foreground: colors.stone[300]
        },
        "surface-1": {
          DEFAULT: colors.stone[600],
          foreground: colors.stone[200]
        }
      },
      single: {
        foreground: colors.stone[50],
        border: {
          DEFAULT: rgba(colors.stone[50], 0.15)
        },
        input: {
          DEFAULT: colors.stone[900],
          hover: colors.stone[800]
        },
        ring: rgba(colors.pink[400], 0.25)
      }
    }
  }
};
var theme37 = { light: light33, dark: dark33 };
var pink_teal_default = theme37;

// src/themes/purple-yellow.ts
var light34 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.purple[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.yellow[400],
        foreground: colors.black
      },
      destructive: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.yellow[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.stone[900]
        },
        muted: {
          DEFAULT: colors.stone[100],
          foreground: colors.stone[600]
        },
        surface: {
          DEFAULT: colors.stone[200],
          foreground: colors.stone[900]
        },
        "surface-1": {
          DEFAULT: colors.stone[300],
          foreground: colors.stone[900]
        }
      },
      single: {
        foreground: colors.stone[900],
        border: {
          DEFAULT: rgba(colors.stone[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.stone[50]
        },
        ring: rgba(colors.purple[600], 0.2)
      }
    }
  }
};
var dark34 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.purple[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.yellow[300],
        foreground: colors.black
      },
      destructive: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.yellow[300],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.stone[900],
          foreground: colors.stone[50]
        },
        muted: {
          DEFAULT: colors.stone[800],
          foreground: colors.stone[400]
        },
        surface: {
          DEFAULT: colors.stone[700],
          foreground: colors.stone[300]
        },
        "surface-1": {
          DEFAULT: colors.stone[600],
          foreground: colors.stone[200]
        }
      },
      single: {
        foreground: colors.stone[50],
        border: {
          DEFAULT: rgba(colors.stone[50], 0.15)
        },
        input: {
          DEFAULT: colors.stone[900],
          hover: colors.stone[800]
        },
        ring: rgba(colors.purple[400], 0.25)
      }
    }
  }
};
var theme38 = { light: light34, dark: dark34 };
var purple_yellow_default = theme38;

// src/themes/rainbow.ts
var light35 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.blue[600],
        foreground: colors.white
        // foregroundHover/Active not defined → falls back to foreground
      },
      accent: {
        DEFAULT: colors.violet[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.green[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue11[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.slate[900]
          // No hover/active for background (rarely needed)
        },
        muted: {
          DEFAULT: colors.slate[100],
          foreground: colors.slate[600]
        },
        surface: {
          DEFAULT: colors.slate[200],
          foreground: colors.slate[900]
        },
        "surface-1": {
          DEFAULT: colors.slate[300],
          foreground: colors.slate[900]
        }
      },
      single: {
        // Plain string: same value for all states
        foreground: colors.slate[900],
        // Object with explicit hover/active
        border: {
          DEFAULT: rgba(colors.slate[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.slate[50]
          // active not defined → falls back to DEFAULT
        },
        ring: rgba(colors.blue[600], 0.2)
      }
    }
  }
};
var dark35 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.blue[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.violet[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.green[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue11[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.slate[900],
          foreground: colors.slate[50]
        },
        muted: {
          DEFAULT: colors.slate[800],
          foreground: colors.slate[400]
        },
        surface: {
          DEFAULT: colors.slate[700],
          foreground: colors.slate[300]
        },
        "surface-1": {
          DEFAULT: colors.slate[600],
          foreground: colors.slate[200]
        }
      },
      single: {
        foreground: colors.slate[50],
        border: {
          DEFAULT: rgba(colors.slate[50], 0.15)
        },
        input: {
          DEFAULT: colors.slate[900],
          hover: colors.slate[800]
        },
        ring: rgba(colors.blue[400], 0.25)
      }
    }
  }
};
var theme39 = { light: light35, dark: dark35 };
var rainbow_default = theme39;

// src/themes/red-blue.ts
var light36 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.blue[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue11[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.slate[900]
        },
        muted: {
          DEFAULT: colors.slate[100],
          foreground: colors.slate[600]
        },
        surface: {
          DEFAULT: colors.slate[200],
          foreground: colors.slate[900]
        },
        "surface-1": {
          DEFAULT: colors.slate[300],
          foreground: colors.slate[900]
        }
      },
      single: {
        foreground: colors.slate[900],
        border: {
          DEFAULT: rgba(colors.slate[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.slate[50]
        },
        ring: rgba(colors.red[600], 0.2)
      }
    }
  }
};
var dark36 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.blue[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue11[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.slate[900],
          foreground: colors.slate[50]
        },
        muted: {
          DEFAULT: colors.slate[800],
          foreground: colors.slate[400]
        },
        surface: {
          DEFAULT: colors.slate[700],
          foreground: colors.slate[300]
        },
        "surface-1": {
          DEFAULT: colors.slate[600],
          foreground: colors.slate[200]
        }
      },
      single: {
        foreground: colors.slate[50],
        border: {
          DEFAULT: rgba(colors.slate[50], 0.15)
        },
        input: {
          DEFAULT: colors.slate[900],
          hover: colors.slate[800]
        },
        ring: rgba(colors.red[400], 0.25)
      }
    }
  }
};
var theme40 = { light: light36, dark: dark36 };
var red_blue_default = theme40;

// src/themes/red-cyan.ts
var light37 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.cyan[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.orange[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.stone[900]
        },
        muted: {
          DEFAULT: colors.stone[100],
          foreground: colors.stone[600]
        },
        surface: {
          DEFAULT: colors.stone[200],
          foreground: colors.stone[900]
        },
        "surface-1": {
          DEFAULT: colors.stone[300],
          foreground: colors.stone[900]
        }
      },
      single: {
        foreground: colors.stone[900],
        border: {
          DEFAULT: rgba(colors.stone[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.stone[50]
        },
        ring: rgba(colors.red[600], 0.2)
      }
    }
  }
};
var dark37 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.cyan[600],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.orange[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.stone[900],
          foreground: colors.stone[50]
        },
        muted: {
          DEFAULT: colors.stone[800],
          foreground: colors.stone[400]
        },
        surface: {
          DEFAULT: colors.stone[700],
          foreground: colors.stone[300]
        },
        "surface-1": {
          DEFAULT: colors.stone[600],
          foreground: colors.stone[200]
        }
      },
      single: {
        foreground: colors.stone[50],
        border: {
          DEFAULT: rgba(colors.stone[50], 0.15)
        },
        input: {
          DEFAULT: colors.stone[900],
          hover: colors.stone[800]
        },
        ring: rgba(colors.red[400], 0.25)
      }
    }
  }
};
var theme41 = { light: light37, dark: dark37 };
var red_cyan_default = theme41;

// src/themes/red-sky.ts
var light38 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.sky[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.stone[900]
        },
        muted: {
          DEFAULT: colors.stone[100],
          foreground: colors.stone[600]
        },
        surface: {
          DEFAULT: colors.stone[200],
          foreground: colors.stone[900]
        },
        "surface-1": {
          DEFAULT: colors.stone[300],
          foreground: colors.stone[900]
        }
      },
      single: {
        foreground: colors.stone[900],
        border: {
          DEFAULT: rgba(colors.stone[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.stone[50]
        },
        ring: rgba(colors.red[600], 0.2)
      }
    }
  }
};
var dark38 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.sky[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.stone[900],
          foreground: colors.stone[50]
        },
        muted: {
          DEFAULT: colors.stone[800],
          foreground: colors.stone[400]
        },
        surface: {
          DEFAULT: colors.stone[700],
          foreground: colors.stone[300]
        },
        "surface-1": {
          DEFAULT: colors.stone[600],
          foreground: colors.stone[200]
        }
      },
      single: {
        foreground: colors.stone[50],
        border: {
          DEFAULT: rgba(colors.stone[50], 0.15)
        },
        input: {
          DEFAULT: colors.stone[900],
          hover: colors.stone[800]
        },
        ring: rgba(colors.red[400], 0.25)
      }
    }
  }
};
var theme42 = { light: light38, dark: dark38 };
var red_sky_default = theme42;

// src/themes/red-sky-slate.ts
var light39 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.sky[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue11[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.slate[900]
        },
        muted: {
          DEFAULT: colors.slate[100],
          foreground: colors.slate[600]
        },
        surface: {
          DEFAULT: colors.slate[200],
          foreground: colors.slate[900]
        },
        "surface-1": {
          DEFAULT: colors.slate[300],
          foreground: colors.slate[900]
        }
      },
      single: {
        foreground: colors.slate[900],
        border: {
          DEFAULT: rgba(colors.slate[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.slate[50]
        },
        ring: rgba(colors.red[600], 0.2)
      }
    }
  }
};
var dark39 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.sky[600],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue11[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.slate[900],
          foreground: colors.slate[50]
        },
        muted: {
          DEFAULT: colors.slate[800],
          foreground: colors.slate[400]
        },
        surface: {
          DEFAULT: colors.slate[700],
          foreground: colors.slate[300]
        },
        "surface-1": {
          DEFAULT: colors.slate[600],
          foreground: colors.slate[200]
        }
      },
      single: {
        foreground: colors.slate[50],
        border: {
          DEFAULT: rgba(colors.slate[50], 0.15)
        },
        input: {
          DEFAULT: colors.slate[900],
          hover: colors.slate[800]
        },
        ring: rgba(colors.red[400], 0.25)
      }
    }
  }
};
var theme43 = { light: light39, dark: dark39 };
var red_sky_slate_default = theme43;

// src/themes/rose-teal.ts
var light40 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.teal[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.orange[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.neutral[900]
        },
        muted: {
          DEFAULT: colors.neutral[100],
          foreground: colors.neutral[600]
        },
        surface: {
          DEFAULT: colors.neutral[200],
          foreground: colors.neutral[900]
        },
        "surface-1": {
          DEFAULT: colors.neutral[300],
          foreground: colors.neutral[900]
        }
      },
      single: {
        foreground: colors.neutral[900],
        border: {
          DEFAULT: rgba(colors.neutral[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.neutral[50]
        },
        ring: rgba(colors.rose[600], 0.2)
      }
    }
  }
};
var dark40 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.orange[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.neutral[900],
          foreground: colors.neutral[50]
        },
        muted: {
          DEFAULT: colors.neutral[800],
          foreground: colors.neutral[400]
        },
        surface: {
          DEFAULT: colors.neutral[700],
          foreground: colors.neutral[300]
        },
        "surface-1": {
          DEFAULT: colors.neutral[600],
          foreground: colors.neutral[200]
        }
      },
      single: {
        foreground: colors.neutral[50],
        border: {
          DEFAULT: rgba(colors.neutral[50], 0.15)
        },
        input: {
          DEFAULT: colors.neutral[900],
          hover: colors.neutral[800]
        },
        ring: rgba(colors.rose[400], 0.25)
      }
    }
  }
};
var theme44 = { light: light40, dark: dark40 };
var rose_teal_default = theme44;

// src/themes/sky-amber.ts
var light41 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.sky[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.amber[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.stone[900]
        },
        muted: {
          DEFAULT: colors.stone[100],
          foreground: colors.stone[600]
        },
        surface: {
          DEFAULT: colors.stone[200],
          foreground: colors.stone[900]
        },
        "surface-1": {
          DEFAULT: colors.stone[300],
          foreground: colors.stone[900]
        }
      },
      single: {
        foreground: colors.stone[900],
        border: {
          DEFAULT: rgba(colors.stone[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.stone[50]
        },
        ring: rgba(colors.sky[600], 0.2)
      }
    }
  }
};
var dark41 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.sky[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      destructive: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.stone[900],
          foreground: colors.stone[50]
        },
        muted: {
          DEFAULT: colors.stone[800],
          foreground: colors.stone[400]
        },
        surface: {
          DEFAULT: colors.stone[700],
          foreground: colors.stone[300]
        },
        "surface-1": {
          DEFAULT: colors.stone[600],
          foreground: colors.stone[200]
        }
      },
      single: {
        foreground: colors.stone[50],
        border: {
          DEFAULT: rgba(colors.stone[50], 0.15)
        },
        input: {
          DEFAULT: colors.stone[900],
          hover: colors.stone[800]
        },
        ring: rgba(colors.sky[400], 0.25)
      }
    }
  }
};
var theme45 = { light: light41, dark: dark41 };
var sky_amber_default = theme45;

// src/themes/slate-cyan.ts
var light42 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.slate[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.cyan[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.neutral[900]
        },
        muted: {
          DEFAULT: colors.neutral[100],
          foreground: colors.neutral[600]
        },
        surface: {
          DEFAULT: colors.neutral[200],
          foreground: colors.neutral[900]
        },
        "surface-1": {
          DEFAULT: colors.neutral[300],
          foreground: colors.neutral[900]
        }
      },
      single: {
        foreground: colors.neutral[900],
        border: {
          DEFAULT: rgba(colors.neutral[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.neutral[50]
        },
        ring: rgba(colors.cyan[600], 0.2)
      }
    }
  }
};
var dark42 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.slate[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.cyan[600],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.neutral[900],
          foreground: colors.neutral[50]
        },
        muted: {
          DEFAULT: colors.neutral[800],
          foreground: colors.neutral[400]
        },
        surface: {
          DEFAULT: colors.neutral[700],
          foreground: colors.neutral[300]
        },
        "surface-1": {
          DEFAULT: colors.neutral[600],
          foreground: colors.neutral[200]
        }
      },
      single: {
        foreground: colors.neutral[50],
        border: {
          DEFAULT: rgba(colors.neutral[50], 0.15)
        },
        input: {
          DEFAULT: colors.neutral[900],
          hover: colors.neutral[800]
        },
        ring: rgba(colors.cyan[400], 0.25)
      }
    }
  }
};
var theme46 = { light: light42, dark: dark42 };
var slate_cyan_default = theme46;

// src/themes/slate-teal-ocean.ts
var light43 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.slate[700],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.teal[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue11[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.slate[50],
          foreground: colors.slate[900]
        },
        muted: {
          DEFAULT: colors.slate[100],
          foreground: colors.slate[600]
        },
        surface: {
          DEFAULT: colors.slate[200],
          foreground: colors.slate[900]
        },
        "surface-1": {
          DEFAULT: colors.slate[300],
          foreground: colors.slate[900]
        }
      },
      single: {
        foreground: colors.slate[900],
        border: {
          DEFAULT: rgba(colors.slate[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.slate[50]
        },
        ring: rgba(colors.teal[500], 0.2)
      }
    }
  }
};
var dark43 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.slate[400],
        foreground: colors.slate[950]
      },
      accent: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue11[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.slate[950],
          foreground: colors.slate[50]
        },
        muted: {
          DEFAULT: colors.slate[900],
          foreground: colors.slate[500]
        },
        surface: {
          DEFAULT: colors.slate[800],
          foreground: colors.slate[400]
        },
        "surface-1": {
          DEFAULT: colors.slate[700],
          foreground: colors.slate[300]
        }
      },
      single: {
        foreground: colors.slate[50],
        border: {
          DEFAULT: rgba(colors.slate[50], 0.15)
        },
        input: {
          DEFAULT: colors.slate[950],
          hover: colors.slate[900]
        },
        ring: rgba(colors.teal[400], 0.25)
      }
    }
  }
};
var theme47 = { light: light43, dark: dark43 };
var slate_teal_ocean_default = theme47;

// src/themes/stone.ts
var theme48 = {
  light: {
    colors: {
      intent: {
        primary: { DEFAULT: colors.stone[800], foreground: colors.white },
        // stone-800, white
        accent: { DEFAULT: colors.stone[500], foreground: colors.white },
        // stone-500, white
        destructive: { DEFAULT: colors.stone[500], foreground: colors.white },
        // stone-500, white
        warning: { DEFAULT: colors.stone[400], foreground: colors.black },
        // stone-400, black
        success: { DEFAULT: colors.stone[500], foreground: colors.white },
        // stone-500, white
        info: { DEFAULT: colors.stone[500], foreground: colors.white }
        // stone-500, white
      },
      role: {
        paired: {
          background: {
            DEFAULT: colors.stone[50],
            foreground: colors.stone[900]
          },
          // stone-50, stone-900
          muted: { DEFAULT: colors.stone[100], foreground: colors.stone[600] },
          // stone-100, stone-600
          surface: {
            DEFAULT: colors.stone[200],
            foreground: colors.stone[900]
          },
          // stone-200, stone-900
          "surface-1": {
            DEFAULT: colors.stone[300],
            foreground: colors.stone[900]
          }
          // stone-300, stone-900
        },
        single: {
          foreground: colors.stone[900],
          // stone-900
          border: { DEFAULT: rgba(colors.stone[900], 0.15) },
          input: { DEFAULT: colors.stone[50], hover: colors.stone[100] },
          // stone-50, stone-100
          ring: rgba(colors.stone[800], 0.2)
          // stone-800
        }
      }
    }
  },
  dark: {
    colors: {
      intent: {
        primary: { DEFAULT: colors.stone[200], foreground: colors.black },
        // stone-200, black
        accent: { DEFAULT: colors.stone[500], foreground: colors.white },
        // stone-500, white
        destructive: { DEFAULT: colors.stone[500], foreground: colors.white },
        // stone-500, white
        warning: { DEFAULT: colors.stone[400], foreground: colors.black },
        // stone-400, black
        success: { DEFAULT: colors.stone[500], foreground: colors.white },
        // stone-500, white
        info: { DEFAULT: colors.stone[500], foreground: colors.white }
        // stone-500, white
      },
      role: {
        paired: {
          background: {
            DEFAULT: colors.stone[900],
            foreground: colors.stone[50]
          },
          // stone-900, stone-50
          muted: { DEFAULT: colors.stone[800], foreground: colors.stone[400] },
          // stone-800, stone-400
          surface: {
            DEFAULT: colors.stone[700],
            foreground: colors.stone[300]
          },
          // stone-700, stone-300
          "surface-1": {
            DEFAULT: colors.stone[600],
            foreground: colors.stone[200]
          }
          // stone-600, stone-200
        },
        single: {
          foreground: colors.stone[50],
          // stone-50
          border: { DEFAULT: rgba(colors.stone[50], 0.15) },
          input: { DEFAULT: colors.stone[900], hover: colors.stone[800] },
          // stone-900, stone-800
          ring: rgba(colors.stone[200], 0.25)
          // stone-200
        }
      }
    }
  }
};
var stone_default = theme48;

// src/themes/stone-orange-earth.ts
var light44 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.stone[700],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.orange[600],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.orange[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.green[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.stone[100],
          foreground: colors.stone[900]
        },
        muted: {
          DEFAULT: colors.stone[200],
          foreground: colors.stone[700]
        },
        surface: {
          DEFAULT: colors.stone[300],
          foreground: colors.stone[900]
        },
        "surface-1": {
          DEFAULT: colors.stone[400],
          foreground: colors.stone[900]
        }
      },
      single: {
        foreground: colors.stone[900],
        border: {
          DEFAULT: rgba(colors.stone[900], 0.15)
        },
        input: {
          DEFAULT: colors.stone[50],
          hover: colors.stone[100]
        },
        ring: rgba(colors.stone[700], 0.2)
      }
    }
  }
};
var dark44 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.stone[400],
        foreground: colors.stone[950]
      },
      accent: {
        DEFAULT: colors.orange[500],
        foreground: colors.black
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.orange[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.green[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.stone[950],
          foreground: colors.stone[100]
        },
        muted: {
          DEFAULT: colors.stone[900],
          foreground: colors.stone[500]
        },
        surface: {
          DEFAULT: colors.stone[800],
          foreground: colors.stone[400]
        },
        "surface-1": {
          DEFAULT: colors.stone[700],
          foreground: colors.stone[300]
        }
      },
      single: {
        foreground: colors.stone[100],
        border: {
          DEFAULT: rgba(colors.stone[100], 0.15)
        },
        input: {
          DEFAULT: colors.stone[950],
          hover: colors.stone[900]
        },
        ring: rgba(colors.stone[400], 0.25)
      }
    }
  }
};
var theme49 = { light: light44, dark: dark44 };
var stone_orange_earth_default = theme49;

// src/themes/stone-teal-oasis.ts
var light45 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.stone[700],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.teal[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.stone[50],
          foreground: colors.stone[900]
        },
        muted: {
          DEFAULT: colors.stone[100],
          foreground: colors.stone[600]
        },
        surface: {
          DEFAULT: colors.stone[200],
          foreground: colors.stone[900]
        },
        "surface-1": {
          DEFAULT: colors.stone[300],
          foreground: colors.stone[900]
        }
      },
      single: {
        foreground: colors.stone[900],
        border: {
          DEFAULT: rgba(colors.stone[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.stone[50]
        },
        ring: rgba(colors.teal[500], 0.2)
      }
    }
  }
};
var dark45 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.stone[400],
        foreground: colors.stone[950]
      },
      accent: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.stone[950],
          foreground: colors.stone[50]
        },
        muted: {
          DEFAULT: colors.stone[900],
          foreground: colors.stone[500]
        },
        surface: {
          DEFAULT: colors.stone[800],
          foreground: colors.stone[400]
        },
        "surface-1": {
          DEFAULT: colors.stone[700],
          foreground: colors.stone[300]
        }
      },
      single: {
        foreground: colors.stone[50],
        border: {
          DEFAULT: rgba(colors.stone[50], 0.15)
        },
        input: {
          DEFAULT: colors.stone[950],
          hover: colors.stone[900]
        },
        ring: rgba(colors.teal[400], 0.25)
      }
    }
  }
};
var theme50 = { light: light45, dark: dark45 };
var stone_teal_oasis_default = theme50;

// src/themes/taupe.ts
var theme51 = {
  light: {
    colors: {
      intent: {
        primary: { DEFAULT: colors.taupe[800], foreground: colors.white },
        accent: { DEFAULT: colors.taupe[500], foreground: colors.white },
        destructive: { DEFAULT: colors.taupe[500], foreground: colors.white },
        warning: { DEFAULT: colors.taupe[400], foreground: colors.black },
        success: { DEFAULT: colors.taupe[500], foreground: colors.white },
        info: { DEFAULT: colors.taupe[500], foreground: colors.white }
      },
      role: {
        paired: {
          background: {
            DEFAULT: colors.taupe[50],
            foreground: colors.taupe[900]
          },
          muted: { DEFAULT: colors.taupe[100], foreground: colors.taupe[600] },
          surface: {
            DEFAULT: colors.taupe[200],
            foreground: colors.taupe[900]
          },
          "surface-1": {
            DEFAULT: colors.taupe[300],
            foreground: colors.taupe[900]
          }
        },
        single: {
          foreground: colors.taupe[900],
          border: { DEFAULT: rgba(colors.taupe[900], 0.15) },
          input: { DEFAULT: colors.taupe[50], hover: colors.taupe[100] },
          ring: rgba(colors.taupe[800], 0.2)
        }
      }
    }
  },
  dark: {
    colors: {
      intent: {
        primary: { DEFAULT: colors.taupe[200], foreground: colors.black },
        accent: { DEFAULT: colors.taupe[500], foreground: colors.white },
        destructive: { DEFAULT: colors.taupe[500], foreground: colors.white },
        warning: { DEFAULT: colors.taupe[400], foreground: colors.black },
        success: { DEFAULT: colors.taupe[500], foreground: colors.white },
        info: { DEFAULT: colors.taupe[500], foreground: colors.white }
      },
      role: {
        paired: {
          background: {
            DEFAULT: colors.taupe[900],
            foreground: colors.taupe[50]
          },
          muted: { DEFAULT: colors.taupe[800], foreground: colors.taupe[400] },
          surface: {
            DEFAULT: colors.taupe[700],
            foreground: colors.taupe[300]
          },
          "surface-1": {
            DEFAULT: colors.taupe[600],
            foreground: colors.taupe[200]
          }
        },
        single: {
          foreground: colors.taupe[50],
          border: { DEFAULT: rgba(colors.taupe[50], 0.15) },
          input: { DEFAULT: colors.taupe[900], hover: colors.taupe[800] },
          ring: rgba(colors.taupe[200], 0.25)
        }
      }
    }
  }
};
var taupe_default = theme51;

// src/themes/taupe-olive-clay.ts
var light46 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.taupe[700],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.olive[600],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.olive[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.taupe[50],
          foreground: colors.taupe[900]
        },
        muted: {
          DEFAULT: colors.taupe[100],
          foreground: colors.taupe[600]
        },
        surface: {
          DEFAULT: colors.taupe[200],
          foreground: colors.taupe[900]
        },
        "surface-1": {
          DEFAULT: colors.taupe[300],
          foreground: colors.taupe[900]
        }
      },
      single: {
        foreground: colors.taupe[900],
        border: {
          DEFAULT: rgba(colors.taupe[900], 0.15)
        },
        input: {
          DEFAULT: colors.taupe[50],
          hover: colors.taupe[100]
        },
        ring: rgba(colors.taupe[700], 0.2)
      }
    }
  }
};
var dark46 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.taupe[300],
        foreground: colors.black
      },
      accent: {
        DEFAULT: colors.olive[400],
        foreground: colors.black
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.olive[400],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[400],
        foreground: colors.black
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.taupe[900],
          foreground: colors.taupe[50]
        },
        muted: {
          DEFAULT: colors.taupe[800],
          foreground: colors.taupe[400]
        },
        surface: {
          DEFAULT: colors.taupe[700],
          foreground: colors.taupe[300]
        },
        "surface-1": {
          DEFAULT: colors.taupe[600],
          foreground: colors.taupe[200]
        }
      },
      single: {
        foreground: colors.taupe[50],
        border: {
          DEFAULT: rgba(colors.taupe[50], 0.15)
        },
        input: {
          DEFAULT: colors.taupe[900],
          hover: colors.taupe[800]
        },
        ring: rgba(colors.taupe[300], 0.25)
      }
    }
  }
};
var theme52 = { light: light46, dark: dark46 };
var taupe_olive_clay_default = theme52;

// src/themes/taupe-rose-blush.ts
var light47 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.pink[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.taupe[50],
          foreground: colors.taupe[900]
        },
        muted: {
          DEFAULT: colors.taupe[100],
          foreground: colors.taupe[600]
        },
        surface: {
          DEFAULT: colors.taupe[200],
          foreground: colors.taupe[900]
        },
        "surface-1": {
          DEFAULT: colors.taupe[300],
          foreground: colors.taupe[900]
        }
      },
      single: {
        foreground: colors.taupe[900],
        border: {
          DEFAULT: rgba(colors.taupe[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.taupe[50]
        },
        ring: rgba(colors.rose[600], 0.2)
      }
    }
  }
};
var dark47 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.pink[600],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.taupe[900],
          foreground: colors.taupe[50]
        },
        muted: {
          DEFAULT: colors.taupe[800],
          foreground: colors.taupe[400]
        },
        surface: {
          DEFAULT: colors.taupe[700],
          foreground: colors.taupe[300]
        },
        "surface-1": {
          DEFAULT: colors.taupe[600],
          foreground: colors.taupe[200]
        }
      },
      single: {
        foreground: colors.taupe[50],
        border: {
          DEFAULT: rgba(colors.taupe[50], 0.15)
        },
        input: {
          DEFAULT: colors.taupe[900],
          hover: colors.taupe[800]
        },
        ring: rgba(colors.rose[400], 0.25)
      }
    }
  }
};
var theme53 = { light: light47, dark: dark47 };
var taupe_rose_blush_default = theme53;

// src/themes/teal-rose.ts
var light48 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.orange[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.neutral[900]
        },
        muted: {
          DEFAULT: colors.neutral[100],
          foreground: colors.neutral[600]
        },
        surface: {
          DEFAULT: colors.neutral[200],
          foreground: colors.neutral[900]
        },
        "surface-1": {
          DEFAULT: colors.neutral[300],
          foreground: colors.neutral[900]
        }
      },
      single: {
        foreground: colors.neutral[900],
        border: {
          DEFAULT: rgba(colors.neutral[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.neutral[50]
        },
        ring: rgba(colors.teal[600], 0.2)
      }
    }
  }
};
var dark48 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.teal[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.orange[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.teal[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.neutral[900],
          foreground: colors.neutral[50]
        },
        muted: {
          DEFAULT: colors.neutral[800],
          foreground: colors.neutral[400]
        },
        surface: {
          DEFAULT: colors.neutral[700],
          foreground: colors.neutral[300]
        },
        "surface-1": {
          DEFAULT: colors.neutral[600],
          foreground: colors.neutral[200]
        }
      },
      single: {
        foreground: colors.neutral[50],
        border: {
          DEFAULT: rgba(colors.neutral[50], 0.15)
        },
        input: {
          DEFAULT: colors.neutral[900],
          hover: colors.neutral[800]
        },
        ring: rgba(colors.teal[400], 0.25)
      }
    }
  }
};
var theme54 = { light: light48, dark: dark48 };
var teal_rose_default = theme54;

// src/themes/velvet.ts
var light49 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.rose[900],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.orange[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.rose[50],
          foreground: colors.rose[950]
        },
        muted: {
          DEFAULT: colors.rose[100],
          foreground: colors.rose[800]
        },
        surface: {
          DEFAULT: colors.rose[200],
          foreground: colors.rose[950]
        },
        "surface-1": {
          DEFAULT: colors.rose[300],
          foreground: colors.rose[950]
        }
      },
      single: {
        foreground: colors.rose[950],
        border: {
          DEFAULT: rgba(colors.rose[950], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.rose[50]
        },
        ring: rgba(colors.rose[900], 0.2)
      }
    }
  }
};
var dark49 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.rose[400],
        foreground: colors.black
      },
      accent: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.orange[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.rose[950],
          foreground: colors.rose[50]
        },
        muted: {
          DEFAULT: colors.rose[900],
          foreground: colors.rose[300]
        },
        surface: {
          DEFAULT: colors.rose[800],
          foreground: colors.rose[200]
        },
        "surface-1": {
          DEFAULT: colors.rose[700],
          foreground: colors.rose[100]
        }
      },
      single: {
        foreground: colors.rose[50],
        border: {
          DEFAULT: rgba(colors.rose[50], 0.15)
        },
        input: {
          DEFAULT: colors.rose[950],
          hover: colors.rose[900]
        },
        ring: rgba(colors.rose[400], 0.25)
      }
    }
  }
};
var theme55 = { light: light49, dark: dark49 };
var velvet_default = theme55;

// src/themes/violet-lime.ts
var light50 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.violet[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.lime[500],
        foreground: colors.black
      },
      destructive: {
        DEFAULT: colors.rose[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.lime[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.lime[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.white,
          foreground: colors.neutral[900]
        },
        muted: {
          DEFAULT: colors.neutral[100],
          foreground: colors.neutral[600]
        },
        surface: {
          DEFAULT: colors.neutral[200],
          foreground: colors.neutral[900]
        },
        "surface-1": {
          DEFAULT: colors.neutral[300],
          foreground: colors.neutral[900]
        }
      },
      single: {
        foreground: colors.neutral[900],
        border: {
          DEFAULT: rgba(colors.neutral[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.neutral[50]
        },
        ring: rgba(colors.violet[600], 0.2)
      }
    }
  }
};
var dark50 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.violet[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.lime[400],
        foreground: colors.black
      },
      destructive: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.lime[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.lime[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.neutral[900],
          foreground: colors.neutral[50]
        },
        muted: {
          DEFAULT: colors.neutral[800],
          foreground: colors.neutral[400]
        },
        surface: {
          DEFAULT: colors.neutral[700],
          foreground: colors.neutral[300]
        },
        "surface-1": {
          DEFAULT: colors.neutral[600],
          foreground: colors.neutral[200]
        }
      },
      single: {
        foreground: colors.neutral[50],
        border: {
          DEFAULT: rgba(colors.neutral[50], 0.15)
        },
        input: {
          DEFAULT: colors.neutral[900],
          hover: colors.neutral[800]
        },
        ring: rgba(colors.violet[400], 0.25)
      }
    }
  }
};
var theme56 = { light: light50, dark: dark50 };
var violet_lime_default = theme56;

// src/themes/violet-rose-dusk.ts
var light51 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.violet[600],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.neutral[50],
          foreground: colors.zinc[900]
        },
        muted: {
          DEFAULT: colors.zinc[100],
          foreground: colors.zinc[600]
        },
        surface: {
          DEFAULT: colors.zinc[200],
          foreground: colors.zinc[900]
        },
        "surface-1": {
          DEFAULT: colors.zinc[300],
          foreground: colors.zinc[900]
        }
      },
      single: {
        foreground: colors.zinc[900],
        border: {
          DEFAULT: rgba(colors.zinc[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: colors.neutral[50]
        },
        ring: rgba(colors.violet[500], 0.2)
      }
    }
  }
};
var dark51 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: colors.violet[500],
        foreground: colors.white
      },
      accent: {
        DEFAULT: colors.rose[500],
        foreground: colors.white
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: colors.zinc[950],
          foreground: colors.neutral[50]
        },
        muted: {
          DEFAULT: colors.zinc[900],
          foreground: colors.zinc[500]
        },
        surface: {
          DEFAULT: colors.zinc[800],
          foreground: colors.zinc[400]
        },
        "surface-1": {
          DEFAULT: colors.zinc[700],
          foreground: colors.zinc[300]
        }
      },
      single: {
        foreground: colors.neutral[50],
        border: {
          DEFAULT: rgba(colors.neutral[50], 0.15)
        },
        input: {
          DEFAULT: colors.zinc[950],
          hover: colors.zinc[900]
        },
        ring: rgba(colors.violet[400], 0.25)
      }
    }
  }
};
var theme57 = { light: light51, dark: dark51 };
var violet_rose_dusk_default = theme57;

// src/themes/watermelon.ts
var pink2 = "#f6329b";
var mint3 = "#5deab5";
var rind = {
  50: "#f2faf6",
  100: "#e4f2ea",
  200: "#d2e7dc",
  300: "#bedacb",
  500: "#5f7a6c",
  600: "#476053",
  // added for muted text at 4.5:1 on every layer
  900: "#14281e"
};
var flesh = {
  50: "#fbf3f7",
  200: "#e7d4dd",
  300: "#d4bac7",
  400: "#b394a4",
  600: "#5a384c",
  700: "#482b3d",
  800: "#36202e",
  900: "#251521"
};
var light52 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: pink2,
        foreground: colors.white
      },
      accent: {
        DEFAULT: mint3,
        foreground: colors.emerald[950]
      },
      destructive: {
        DEFAULT: colors.red[600],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[500],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[600],
        foreground: colors.white
      },
      info: {
        DEFAULT: infoBlue08[600],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: rind[50],
          foreground: rind[900]
        },
        muted: {
          DEFAULT: rind[100],
          foreground: rind[600]
        },
        surface: {
          DEFAULT: rind[200],
          foreground: rind[900]
        },
        "surface-1": {
          DEFAULT: rind[300],
          foreground: rind[900]
        }
      },
      single: {
        foreground: rind[900],
        border: {
          DEFAULT: rgba(rind[900], 0.15)
        },
        input: {
          DEFAULT: colors.white,
          hover: rind[50]
        },
        ring: rgba(pink2, 0.2)
      }
    }
  }
};
var dark52 = {
  colors: {
    intent: {
      primary: {
        DEFAULT: pink2,
        foreground: colors.white
      },
      accent: {
        DEFAULT: mint3,
        foreground: colors.emerald[950]
      },
      destructive: {
        DEFAULT: colors.red[500],
        foreground: colors.white
      },
      warning: {
        DEFAULT: colors.amber[400],
        foreground: colors.black
      },
      success: {
        DEFAULT: colors.emerald[500],
        foreground: colors.black
      },
      info: {
        DEFAULT: infoBlue08[500],
        foreground: colors.white
      }
    },
    role: {
      paired: {
        background: {
          DEFAULT: flesh[900],
          foreground: flesh[50]
        },
        muted: {
          DEFAULT: flesh[800],
          foreground: flesh[400]
        },
        surface: {
          DEFAULT: flesh[700],
          foreground: flesh[300]
        },
        "surface-1": {
          DEFAULT: flesh[600],
          foreground: flesh[200]
        }
      },
      single: {
        foreground: flesh[50],
        border: {
          DEFAULT: rgba(flesh[50], 0.15)
        },
        input: {
          DEFAULT: flesh[900],
          hover: flesh[800]
        },
        ring: rgba(pink2, 0.25)
      }
    }
  }
};
var theme58 = { light: light52, dark: dark52 };
var watermelon_default = theme58;

// src/themes/zinc.ts
var theme59 = {
  light: {
    colors: {
      intent: {
        primary: { DEFAULT: colors.zinc[800], foreground: colors.white },
        // zinc-800, white
        accent: { DEFAULT: colors.zinc[500], foreground: colors.white },
        // zinc-500, white
        destructive: { DEFAULT: colors.rose[600], foreground: colors.white },
        // rose-600, white
        warning: { DEFAULT: colors.amber[500], foreground: colors.black },
        // amber-500, black
        success: { DEFAULT: colors.emerald[600], foreground: colors.white },
        // emerald-600, white
        info: { DEFAULT: infoBlue08[600], foreground: colors.white }
        // infoBlue08-600, white
      },
      role: {
        paired: {
          background: {
            DEFAULT: colors.zinc[50],
            foreground: colors.zinc[900]
          },
          // zinc-50, zinc-900
          muted: { DEFAULT: colors.zinc[100], foreground: colors.zinc[600] },
          // zinc-100, zinc-600
          surface: { DEFAULT: colors.zinc[200], foreground: colors.zinc[900] },
          // zinc-200, zinc-900
          "surface-1": {
            DEFAULT: colors.zinc[300],
            foreground: colors.zinc[900]
          }
          // zinc-300, zinc-900
        },
        single: {
          foreground: colors.zinc[900],
          // zinc-900
          border: { DEFAULT: rgba(colors.zinc[900], 0.15) },
          input: { DEFAULT: colors.zinc[50], hover: colors.zinc[100] },
          // zinc-50, zinc-100
          ring: rgba(colors.zinc[800], 0.2)
          // zinc-800
        }
      }
    }
  },
  dark: {
    colors: {
      intent: {
        primary: { DEFAULT: colors.zinc[200], foreground: colors.black },
        // zinc-200, black
        accent: { DEFAULT: colors.zinc[500], foreground: colors.white },
        // zinc-500, white
        destructive: { DEFAULT: colors.rose[500], foreground: colors.white },
        // rose-500, white
        warning: { DEFAULT: colors.amber[400], foreground: colors.black },
        // amber-400, black
        success: { DEFAULT: colors.emerald[500], foreground: colors.white },
        // emerald-500, white
        info: { DEFAULT: infoBlue08[500], foreground: colors.white }
        // infoBlue08-500, white
      },
      role: {
        paired: {
          background: {
            DEFAULT: colors.zinc[900],
            foreground: colors.zinc[50]
          },
          // zinc-900, zinc-50
          muted: { DEFAULT: colors.zinc[800], foreground: colors.zinc[400] },
          // zinc-800, zinc-400
          surface: { DEFAULT: colors.zinc[700], foreground: colors.zinc[300] },
          // zinc-700, zinc-300
          "surface-1": {
            DEFAULT: colors.zinc[600],
            foreground: colors.zinc[200]
          }
          // zinc-600, zinc-200
        },
        single: {
          foreground: colors.zinc[50],
          // zinc-50
          border: { DEFAULT: rgba(colors.zinc[50], 0.15) },
          input: { DEFAULT: colors.zinc[900], hover: colors.zinc[800] },
          // zinc-900, zinc-800
          ring: rgba(colors.zinc[200], 0.25)
          // zinc-200
        }
      }
    }
  }
};
var zinc_default = theme59;

// src/themes/mod.ts
var themeNames = [
  "amber-olive-safari",
  "blue-orange",
  "coral-amber",
  "cyan-amber",
  "cyan-fuchsia",
  "cyan-ink",
  "cyan-red",
  "cyan-slate",
  "cyan-violet",
  "disco",
  "electric-lemonade",
  "emerald-amber-forest",
  "emerald-pink",
  "fuchsia-emerald",
  "gray",
  "hummingbird",
  "indigo-amber",
  "lime-fuchsia-neon",
  "mauve",
  "mauve-lime-electric",
  "mauve-teal",
  "mint-graphite",
  "mist",
  "mist-indigo-fjord",
  "mist-violet-aurora",
  "monokai-cyan",
  "monokai-green",
  "monokai-pink",
  "nebula",
  "night-candy",
  "old-glory",
  "olive",
  "olive-amber-safari",
  "orange-pink-sunset",
  "peacock",
  "pink-emerald",
  "pink-teal",
  "purple-yellow",
  "rainbow",
  "red-blue",
  "red-cyan",
  "red-sky",
  "red-sky-slate",
  "rose-teal",
  "sky-amber",
  "slate-cyan",
  "slate-teal-ocean",
  "stone",
  "stone-orange-earth",
  "stone-teal-oasis",
  "taupe",
  "taupe-olive-clay",
  "taupe-rose-blush",
  "teal-rose",
  "velvet",
  "violet-lime",
  "violet-rose-dusk",
  "watermelon",
  "zinc"
];
var bundledThemes = {
  amberOliveSafari: amber_olive_safari_default,
  blueOrange: blue_orange_default,
  coralAmber: coral_amber_default,
  cyanAmber: cyan_amber_default,
  cyanFuchsia: cyan_fuchsia_default,
  cyanInk: cyan_ink_default,
  cyanRed: cyan_red_default,
  cyanSlate: cyan_slate_default,
  cyanViolet: cyan_violet_default,
  disco: disco_default,
  electricLemonade: electric_lemonade_default,
  emeraldAmberForest: emerald_amber_forest_default,
  emeraldPink: emerald_pink_default,
  fuchsiaEmerald: fuchsia_emerald_default,
  gray: gray_default,
  hummingbird: hummingbird_default,
  indigoAmber: indigo_amber_default,
  limeFuchsiaNeon: lime_fuchsia_neon_default,
  mauve: mauve_default,
  mauveLimeElectric: mauve_lime_electric_default,
  mauveTeal: mauve_teal_default,
  mintGraphite: mint_graphite_default,
  mist: mist_default,
  mistIndigoFjord: mist_indigo_fjord_default,
  mistVioletAurora: mist_violet_aurora_default,
  monokaiCyan: monokai_cyan_default,
  monokaiGreen: monokai_green_default,
  monokaiPink: monokai_pink_default,
  nebula: nebula_default,
  nightCandy: night_candy_default,
  oldGlory: old_glory_default,
  olive: olive_default,
  oliveAmberSafari: olive_amber_safari_default,
  orangePinkSunset: orange_pink_sunset_default,
  peacock: peacock_default,
  pinkEmerald: pink_emerald_default,
  pinkTeal: pink_teal_default,
  purpleYellow: purple_yellow_default,
  rainbow: rainbow_default,
  redBlue: red_blue_default,
  redCyan: red_cyan_default,
  redSky: red_sky_default,
  redSkySlate: red_sky_slate_default,
  roseTeal: rose_teal_default,
  skyAmber: sky_amber_default,
  slateCyan: slate_cyan_default,
  slateTealOcean: slate_teal_ocean_default,
  stone: stone_default,
  stoneOrangeEarth: stone_orange_earth_default,
  stoneTealOasis: stone_teal_oasis_default,
  taupe: taupe_default,
  taupeOliveClay: taupe_olive_clay_default,
  taupeRoseBlush: taupe_rose_blush_default,
  tealRose: teal_rose_default,
  velvet: velvet_default,
  violetLime: violet_lime_default,
  violetRoseDusk: violet_rose_dusk_default,
  watermelon: watermelon_default,
  zinc: zinc_default
};
var bundledThemeNames = Object.keys(bundledThemes);
function getBundledTheme(name) {
  return bundledThemes[name];
}

// theme-preview-builder/src/contrast.ts
var CONTRAST_LEVELS = [
  "AAA",
  "AA",
  "AA-large",
  "fail"
];
var CONTRAST_THRESHOLDS = {
  AAA: 7,
  AA: 4.5,
  "AA-large": 3,
  fail: 0
};
var CONTRAST_LEVEL_LABELS = {
  AAA: "AAA",
  AA: "AA",
  "AA-large": "AA large",
  fail: "Fail"
};
var CONTRAST_GROUPS = [
  {
    id: "layer",
    title: "Text on its own layer",
    note: "Body text on the page, on a card, in a field."
  },
  {
    id: "muted",
    title: "Muted text on the other layers",
    note: "Captions, hints and table headers: the secondary text colour."
  },
  {
    id: "fill",
    title: "Label on a colour fill",
    note: "Solid buttons and badges."
  },
  {
    id: "tint",
    title: "Text on a tinted surface",
    note: "Alerts, callouts and soft badges."
  },
  {
    id: "page",
    title: "Coloured text on the page",
    note: "Links, outline buttons, an error under a field."
  }
];
var LAYERS = ["background", "muted", "surface", "surface-1"];
function over(top, under) {
  return {
    r: top.a * top.r + (1 - top.a) * under.r,
    g: top.a * top.g + (1 - top.a) * under.g,
    b: top.a * top.b + (1 - top.a) * under.b,
    a: 1
  };
}
function luminance({ r, g, b }) {
  const lin = (c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
function contrast(x, y) {
  const [hi, lo] = [luminance(x), luminance(y)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
}
function contrastLevel(ratio) {
  return CONTRAST_LEVELS.find((level) => ratio >= CONTRAST_THRESHOLDS[level]) ?? "fail";
}
function formatRatio(ratio) {
  if (ratio === null) return "n/a";
  return (Math.floor(ratio * 100 + 1e-9) / 100).toFixed(2);
}
function contrastPairs(schema) {
  const layers = LAYERS.filter((layer) => layer in schema.colors.role.paired);
  const intents = Object.keys(schema.colors.intent);
  const pair = (group, text, on) => ({
    id: `${text}/${on}`,
    group,
    text,
    on
  });
  return [
    ...layers.map((layer) => pair("layer", `${layer}-foreground`, layer)),
    pair("layer", "foreground", "input"),
    ...layers.filter((layer) => layer !== "muted").map((layer) => pair("muted", "muted-foreground", layer)),
    ...intents.map((intent) => pair("fill", `${intent}-foreground`, intent)),
    ...intents.map(
      (intent) => pair("tint", `surface-${intent}-foreground`, `surface-${intent}`)
    ),
    ...intents.map(
      (intent) => pair("page", `surface-${intent}-foreground`, "background")
    )
  ];
}
function summarizeContrast(results) {
  const counts = {
    AAA: 0,
    AA: 0,
    "AA-large": 0,
    fail: 0
  };
  let unmeasured = 0;
  let weakest = null;
  for (const result of results) {
    if (result.ratio === null || result.level === null) {
      unmeasured++;
      continue;
    }
    counts[result.level]++;
    if (weakest === null || result.ratio < weakest.ratio)
      weakest = result;
  }
  return {
    pairs: results.length,
    counts,
    unmeasured,
    level: unmeasured || !weakest ? null : weakest.level,
    weakest
  };
}
function checkContrast(schema, mode) {
  const tokens = generateCssTokens(schema, "", { mode, fallback: "static" });
  const read = (token) => {
    const value = tokens[`color-${token}`];
    return value === void 0 ? null : evaluateColorExpression(value, (name) => tokens[name]);
  };
  const page = read("background");
  const backdrop = page && page.a >= 1 ? page : null;
  const results = contrastPairs(schema).map((pair) => {
    const fill = read(pair.on);
    const on = fill && fill.a < 1 ? backdrop && over(fill, backdrop) : fill;
    const ink = read(pair.text);
    const text = ink && on && ink.a < 1 ? over(ink, on) : ink;
    if (!text || !on) {
      return {
        ...pair,
        mode,
        ratio: null,
        level: null,
        textColor: null,
        onColor: null
      };
    }
    const ratio = contrast(text, on);
    return {
      ...pair,
      mode,
      ratio,
      level: contrastLevel(ratio),
      textColor: formatColor(text),
      onColor: formatColor(on)
    };
  });
  return { results, summary: summarizeContrast(results) };
}
function checkThemeContrast(theme60) {
  const light53 = checkContrast(theme60.light, "light");
  const dark53 = theme60.dark ? checkContrast(theme60.dark, "dark") : null;
  return {
    light: light53,
    dark: dark53,
    summary: summarizeContrast([...light53.results, ...dark53?.results ?? []])
  };
}

// theme-preview-builder/src/recipe.ts
var SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
var CHROMATIC_FAMILIES = [
  "red",
  "orange",
  "amber",
  "yellow",
  "lime",
  "green",
  "emerald",
  "teal",
  "cyan",
  "sky",
  "blue",
  "indigo",
  "violet",
  "purple",
  "fuchsia",
  "pink",
  "rose"
];
var NEUTRAL_FAMILIES = [
  "slate",
  "gray",
  "mist",
  "zinc",
  "neutral",
  "stone",
  "taupe",
  "olive",
  "mauve"
];
var TEXT_CONTRAST = 4.5;
var FILL_LABEL_CONTRAST = 3;
var DARK_FILL_CONTRAST = 3;
var MIN_SEMANTIC_DISTANCE = 0.08;
var MIN_ACCENT_DISTANCE = 0.06;
var MIN_SURFACE_DISTANCE = 0.08;
var MIN_INFO_DISTANCE = 0.05;
var MIN_UNDERTONE_CHROMA = 0.01;
var WHITE = colors.white;
var BLACK = colors.black;
var ramp = (family) => colors[family];
var PARSED = /* @__PURE__ */ new Map();
var OKLAB = /* @__PURE__ */ new Map();
var LUMINANCE = /* @__PURE__ */ new Map();
function rgb(value) {
  let parsed = PARSED.get(value);
  if (!parsed) {
    parsed = parseColor(value) ?? void 0;
    if (!parsed) throw new TypeError(`Unparseable color: ${value}`);
    PARSED.set(value, parsed);
  }
  return parsed;
}
function oklab(value) {
  let lab = OKLAB.get(value);
  if (!lab) {
    const { r, g, b } = rgb(value);
    lab = srgbToOklab(r, g, b);
    OKLAB.set(value, lab);
  }
  return lab;
}
function deltaE(x, y) {
  const [l1, a1, b1] = oklab(x);
  const [l2, a2, b2] = oklab(y);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}
function luminance2(value) {
  let y = LUMINANCE.get(value);
  if (y === void 0) {
    const { r, g, b } = rgb(value);
    const lin = (c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    y = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    LUMINANCE.set(value, y);
  }
  return y;
}
function contrast2(x, y) {
  const p = luminance2(x);
  const q = luminance2(y);
  return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05);
}
function chromaAndHue(family) {
  const [, a, b] = oklab(ramp(family)[500]);
  return {
    chroma: Math.hypot(a, b),
    hue: (Math.atan2(b, a) * 180 / Math.PI + 360) % 360
  };
}
function hueDistance(h1, h2) {
  const d = Math.abs(h1 - h2) % 360;
  return d > 180 ? 360 - d : d;
}
function familyDistance(x, y, step) {
  return deltaE(ramp(x)[step], ramp(y)[step]);
}
function isNeutralFamily(family) {
  return NEUTRAL_FAMILIES.includes(family);
}
function isChromaticFamily(family) {
  return CHROMATIC_FAMILIES.includes(family);
}
function isRecipeFamily(family) {
  return isNeutralFamily(family) || isChromaticFamily(family);
}
function isShade(value) {
  return SHADES.includes(value);
}
var TEXT_GREYS = /* @__PURE__ */ new Map();
function textGrey(family) {
  if (isNeutralFamily(family)) return family;
  let grey = TEXT_GREYS.get(family);
  if (!grey) {
    const { hue } = chromaAndHue(family);
    const distance = (g) => hueDistance(chromaAndHue(g).hue, hue);
    grey = NEUTRAL_FAMILIES.filter(
      (g) => chromaAndHue(g).chroma >= MIN_UNDERTONE_CHROMA
    ).reduce((x, y) => distance(y) < distance(x) ? y : x);
    TEXT_GREYS.set(family, grey);
  }
  return grey;
}
function settled(recipe) {
  return recipe.dark === "coloured" && isNeutralFamily(recipe.neutral) ? { ...recipe, dark: "deep" } : recipe;
}
function lighter(shade) {
  return SHADES[Math.max(0, SHADES.indexOf(shade) - 1)];
}
function mirrored(shade) {
  return SHADES[SHADES.length - 1 - SHADES.indexOf(shade)];
}
function defaultShade(role, family) {
  if (isNeutralFamily(family)) return role === "primary" ? 800 : 600;
  return role === "primary" ? 600 : 500;
}
function blockedReason(primary, accent) {
  if (primary === accent) return "The same colour as the primary.";
  if (familyDistance(primary, accent, 500) < MIN_ACCENT_DISTANCE) {
    return `Too close to ${primary} to tell the two apart.`;
  }
  return null;
}
function defaultAccentFamily(primary) {
  let accent = DEFAULT_ACCENTS.get(primary);
  if (!accent) {
    accent = findDefaultAccent(primary);
    DEFAULT_ACCENTS.set(primary, accent);
  }
  return accent;
}
var DEFAULT_ACCENTS = /* @__PURE__ */ new Map();
function findDefaultAccent(primary) {
  const { chroma, hue } = chromaAndHue(primary);
  const open = CHROMATIC_FAMILIES.filter((f) => !blockedReason(primary, f));
  const quiet = open.filter((f) => !accentFindings(startingRecipe(primary, f)).length);
  const families = quiet.length ? quiet : open;
  if (isNeutralFamily(primary)) {
    if (chroma < MIN_UNDERTONE_CHROMA && families.includes("blue")) return "blue";
    return byHue(families, hue, "nearest");
  }
  return byHue(families, hue, "furthest");
}
function byHue(families, hue, pick) {
  const sign = pick === "nearest" ? 1 : -1;
  return [...families].sort(
    (x, y) => sign * (hueDistance(chromaAndHue(x).hue, hue) - hueDistance(chromaAndHue(y).hue, hue))
  )[0];
}
function startingRecipe(primary, accent) {
  return {
    primary: { family: primary, shade: defaultShade("primary", primary) },
    accent: { family: accent, shade: defaultShade("accent", accent) },
    neutral: defaultNeutral(primary),
    page: "white",
    dark: "soft"
  };
}
function accentFindings(recipe) {
  return buildRecipeTheme(recipe).findings.filter(
    (f) => f.against === "accent" || f.against === "surface" && f.intent === "accent"
  );
}
function defaultNeutral(primary) {
  return isNeutralFamily(primary) ? primary : "neutral";
}
function defaultRecipe(primary) {
  return startingRecipe(primary, defaultAccentFamily(primary));
}
function moved(role, current, family) {
  const sameKind = isNeutralFamily(current.family) === isNeutralFamily(family);
  return { family, shade: sameKind ? current.shade : defaultShade(role, family) };
}
function withPrimaryFamily(recipe, family) {
  if (!recipe) return defaultRecipe(family);
  const old = recipe.primary.family;
  const accentUntouched = recipe.accent.family === defaultAccentFamily(old);
  const accentFamily = accentUntouched || blockedReason(family, recipe.accent.family) ? defaultAccentFamily(family) : recipe.accent.family;
  return {
    ...recipe,
    primary: moved("primary", recipe.primary, family),
    accent: moved("accent", recipe.accent, accentFamily),
    neutral: recipe.neutral === defaultNeutral(old) ? defaultNeutral(family) : recipe.neutral
  };
}
function withAccentFamily(recipe, family) {
  return { ...recipe, accent: moved("accent", recipe.accent, family) };
}
function withNeutralFamily(recipe, family) {
  return settled({ ...recipe, neutral: family });
}
var GROUP_LABELS = {
  opposite: "Opposite",
  apart: "Apart",
  near: "Near",
  neighbour: "Neighbouring",
  any: "Colours",
  neutral: "Neutral"
};
function accentGroupId(distance) {
  if (distance >= 135) return "opposite";
  if (distance >= 75) return "apart";
  if (distance >= 30) return "near";
  return "neighbour";
}
function accentOptions(recipe) {
  const primary = recipe.primary.family;
  const option = (family) => {
    const blocked = blockedReason(primary, family);
    if (blocked) return { family, status: "blocked", reason: blocked };
    const findings = accentFindings(withAccentFamily(recipe, family));
    if (!findings.length) return { family, status: "ok" };
    return {
      family,
      status: "caution",
      reason: findings.map((f) => f.message).join(" ")
    };
  };
  const groups = [];
  const add = (id, families) => {
    if (!families.length) return;
    groups.push({ id, label: GROUP_LABELS[id], options: families.map(option) });
  };
  if (isNeutralFamily(primary)) {
    add("any", CHROMATIC_FAMILIES);
  } else {
    const hue = chromaAndHue(primary).hue;
    const distance = (f) => hueDistance(chromaAndHue(f).hue, hue);
    const others = CHROMATIC_FAMILIES.filter((f) => f !== primary).sort(
      (x, y) => distance(y) - distance(x)
    );
    for (const id of ["opposite", "apart", "near", "neighbour"]) {
      add(
        id,
        others.filter((f) => accentGroupId(distance(f)) === id)
      );
    }
  }
  add("neutral", NEUTRAL_FAMILIES);
  return groups;
}
var MODES = ["light", "dark"];
var BRAND_ROLES = ["primary", "accent"];
var SEMANTIC = {
  destructive: {
    families: ["red", "rose"],
    steps: { light: [600, 700], dark: [500, 600] }
  },
  warning: {
    families: ["amber", "orange", "yellow"],
    steps: { light: [500, 600], dark: [400, 500] }
  },
  success: {
    families: ["emerald", "teal", "green", "lime"],
    steps: { light: [600, 700], dark: [500, 600] }
  }
};
var INFO_STEP = { light: 600, dark: 500 };
var BORDER_ALPHA = 0.15;
var RING_ALPHA = { light: 0.2, dark: 0.25 };
var LIGHT_TEXT = [[900], [500, 600, 700], [900], [900]];
var LADDERS = {
  light: {
    white: {
      fills: ["white", 100, 200, 300],
      text: LIGHT_TEXT,
      foreground: 900,
      input: "white",
      inputHover: 50
    },
    tinted: {
      fills: [50, 100, 200, 300],
      text: LIGHT_TEXT,
      foreground: 900,
      input: "white",
      inputHover: 50
    }
  },
  lightColour: {
    white: {
      fills: ["white", 50, 100, 200],
      text: LIGHT_TEXT,
      foreground: 900,
      input: "white",
      inputHover: 50
    },
    tinted: {
      fills: [50, 100, 200, 300],
      text: LIGHT_TEXT,
      foreground: 900,
      input: "white",
      inputHover: 50
    }
  },
  dark: {
    soft: {
      fills: [900, 800, 700, 600],
      text: [[50], [400, 300], [300, 200], [200, 100]],
      foreground: 50,
      input: 900,
      inputHover: 800
    },
    deep: {
      fills: [950, 900, 800, 700],
      text: [[50], [500, 400, 300], [400, 300], [300, 200]],
      foreground: 50,
      input: 950,
      inputHover: 900
    },
    coloured: {
      fills: [950, 900, 800, 700],
      text: [[50], [400, 300], [300, 200], [200, 100, 50]],
      foreground: 50,
      input: 950,
      inputHover: 900
    }
  }
};
var PAIRED = ["background", "muted", "surface", "surface-1"];
function labelOn(fill) {
  return contrast2(WHITE, fill) >= FILL_LABEL_CONTRAST ? WHITE : BLACK;
}
var filled = (fill) => ({
  DEFAULT: fill,
  foreground: labelOn(fill)
});
function surfacesOf(mode, recipe) {
  const { neutral, page, dark: dark53 } = settled(recipe);
  const text = ramp(textGrey(neutral));
  if (mode === "light") {
    const ladders = isNeutralFamily(neutral) ? LADDERS.light : LADDERS.lightColour;
    return { ladder: ladders[page], fills: ramp(neutral), text };
  }
  return {
    ladder: LADDERS.dark[dark53],
    fills: dark53 === "coloured" ? ramp(neutral) : text,
    text
  };
}
var fillOf = ({ fills }, step) => step === "white" ? WHITE : fills[step];
function darkShade(color, page) {
  if (isNeutralFamily(color.family)) return mirrored(color.shade);
  let shade = color.shade >= 600 ? lighter(color.shade) : color.shade;
  while (contrast2(ramp(color.family)[shade], page) < DARK_FILL_CONTRAST && shade !== SHADES[0]) {
    shade = lighter(shade);
  }
  return shade;
}
function brandFills(recipe) {
  const darkSurfaces = surfacesOf("dark", recipe);
  const darkPage = fillOf(darkSurfaces, darkSurfaces.ladder.fills[0]);
  const fill = (role, mode) => {
    const color = recipe[role];
    return ramp(color.family)[mode === "light" ? color.shade : darkShade(color, darkPage)];
  };
  return {
    light: { primary: fill("primary", "light"), accent: fill("accent", "light") },
    dark: { primary: fill("primary", "dark"), accent: fill("accent", "dark") }
  };
}
function pickSemantic(recipe, brand) {
  const findings = [];
  const measure = (family, step, mode) => {
    let against = "primary";
    let distance = Number.POSITIVE_INFINITY;
    for (const role of BRAND_ROLES) {
      const d = Math.min(
        familyDistance(family, recipe[role].family, step),
        deltaE(ramp(family)[step], brand[mode][role])
      );
      if (d < distance) {
        distance = d;
        against = role;
      }
    }
    return { step, against, distance };
  };
  const score = (intent, family) => {
    const perMode = MODES.map((mode) => {
      const steps = SEMANTIC[intent].steps[mode].map(
        (s) => measure(family, s, mode)
      );
      return steps.find((s) => s.distance >= MIN_SEMANTIC_DISTANCE) ?? steps.reduce((x, y) => y.distance > x.distance ? y : x);
    });
    const nearest = perMode.reduce((x, y) => y.distance < x.distance ? y : x);
    return {
      family,
      steps: { light: perMode[0].step, dark: perMode[1].step },
      against: nearest.against,
      distance: nearest.distance
    };
  };
  const pick = (intent) => {
    let best = null;
    for (const family of SEMANTIC[intent].families) {
      const scored = score(intent, family);
      if (scored.distance >= MIN_SEMANTIC_DISTANCE) return scored;
      if (!best || scored.distance > best.distance) best = scored;
    }
    if (!best) throw new TypeError(`No candidate family for ${intent}`);
    findings.push({
      intent,
      family: best.family,
      against: best.against,
      distance: best.distance,
      message: `${intent} is ${best.family}, close to the ${best.against} (${recipe[best.against].family}). No ${intent} colour stands clearly apart from this brand.`
    });
    return best;
  };
  return {
    picks: {
      destructive: pick("destructive"),
      warning: pick("warning"),
      success: pick("success")
    },
    findings
  };
}
function buildMode(mode, recipe, brand, semantic) {
  const surfaces = surfacesOf(mode, recipe);
  const { ladder, text } = surfaces;
  const paired = PAIRED.map((_, i) => {
    const surface = fillOf(surfaces, ladder.fills[i]);
    const steps = ladder.text[i];
    const step = steps.find((s) => contrast2(text[s], surface) >= TEXT_CONTRAST) ?? steps[steps.length - 1];
    return { DEFAULT: surface, foreground: text[step] };
  });
  const foreground = text[ladder.foreground];
  const meaning = (intent) => filled(ramp(semantic[intent].family)[semantic[intent].steps[mode]]);
  const schema = {
    colors: {
      intent: {
        primary: filled(brand.primary),
        accent: filled(brand.accent),
        destructive: meaning("destructive"),
        warning: meaning("warning"),
        success: meaning("success")
      },
      role: {
        paired: {
          background: paired[0],
          muted: paired[1],
          surface: paired[2],
          "surface-1": paired[3]
        },
        single: {
          foreground,
          border: { DEFAULT: rgba(foreground, BORDER_ALPHA) },
          input: {
            DEFAULT: fillOf(surfaces, ladder.input),
            hover: surfaces.fills[ladder.inputHover]
          },
          ring: rgba(brand.primary, RING_ALPHA[mode])
        }
      }
    }
  };
  return { schema, mutedText: paired[1].foreground };
}
function pickInfoRamp(modes) {
  const clears = (candidate, withBrand) => MODES.every((mode) => {
    const { schema, mutedText } = modes[mode];
    const info = candidate[INFO_STEP[mode]];
    const { primary, accent } = schema.colors.intent;
    const others = withBrand ? [mutedText, primary.DEFAULT, accent.DEFAULT] : [mutedText];
    return others.every((other) => deltaE(info, other) >= MIN_INFO_DISTANCE);
  });
  const ramps = [infoBlue08, infoBlue11];
  return ramps.find((r) => clears(r, true)) ?? ramps.find((r) => clears(r, false)) ?? infoBlue11;
}
var INTENTS = [
  "primary",
  "accent",
  "destructive",
  "warning",
  "success",
  "info"
];
var LAYER_LABELS = {
  background: "the page",
  muted: "the muted layer",
  surface: "the surface layer",
  "surface-1": "the surface-1 layer"
};
function surfaceFindings(theme60) {
  const findings = [];
  for (const mode of MODES) {
    const { intent, role } = theme60[mode].colors;
    for (const name of INTENTS) {
      const fill = intent[name]?.DEFAULT;
      if (!fill) continue;
      let nearest = null;
      for (const layer of PAIRED) {
        const under = role.paired[layer]?.DEFAULT;
        if (!under) continue;
        const distance = deltaE(fill, under);
        if (distance < (nearest?.distance ?? MIN_SURFACE_DISTANCE)) {
          nearest = { layer, under, distance };
        }
      }
      if (!nearest) continue;
      findings.push({
        intent: name,
        against: "surface",
        mode,
        layer: nearest.layer,
        distance: nearest.distance,
        message: `In ${mode} mode ${name}${nameNote(fill)} is hard to see on ${LAYER_LABELS[nearest.layer]}${nameNote(nearest.under)}.`
      });
    }
  }
  return findings;
}
function buildRecipeTheme(recipe) {
  const brand = brandFills(recipe);
  const { picks, findings } = pickSemantic(recipe, brand);
  const modes = {
    light: buildMode("light", recipe, brand.light, picks),
    dark: buildMode("dark", recipe, brand.dark, picks)
  };
  const info = pickInfoRamp(modes);
  for (const mode of MODES) {
    modes[mode].schema.colors.intent.info = filled(info[INFO_STEP[mode]]);
  }
  const theme60 = { light: modes.light.schema, dark: modes.dark.schema };
  return { theme: theme60, findings: [...findings, ...surfaceFindings(theme60)] };
}
var NAMED2 = /* @__PURE__ */ new Map();
for (const family of [...NEUTRAL_FAMILIES, ...CHROMATIC_FAMILIES]) {
  for (const shade of SHADES) {
    const hex = ramp(family)[shade].toLowerCase();
    if (!NAMED2.has(hex)) NAMED2.set(hex, { family, shade });
  }
}
function named(value) {
  if (typeof value !== "string") return null;
  const parsed = parseColor(value);
  if (!parsed || parsed.a < 1) return null;
  const hex = [parsed.r, parsed.g, parsed.b].map(
    (c) => Math.round(c * 255).toString(16).padStart(2, "0")
  ).join("");
  return NAMED2.get(`#${hex}`) ?? null;
}
function nameNote(value) {
  const color = named(value);
  return color ? ` (${color.family}-${color.shade})` : "";
}
function recipeFromTheme(theme60) {
  const light53 = theme60.light?.colors;
  const primary = named(light53?.intent?.primary?.DEFAULT);
  const accent = named(light53?.intent?.accent?.DEFAULT);
  const muted = named(light53?.role?.paired?.muted?.DEFAULT);
  if (!primary || !accent || !muted) return null;
  const page = named(light53?.role?.paired?.background?.DEFAULT);
  const darkPage = named(theme60.dark?.colors?.role?.paired?.background?.DEFAULT);
  const colouredDark = !!darkPage && !isNeutralFamily(darkPage.family);
  return settled({
    primary,
    accent,
    neutral: muted.family,
    page: page ? "tinted" : "white",
    dark: colouredDark ? "coloured" : darkPage?.shade === 950 ? "deep" : "soft"
  });
}
function recipeToParams(recipe) {
  return [
    ["primary", `${recipe.primary.family}-${recipe.primary.shade}`],
    ["accent", `${recipe.accent.family}-${recipe.accent.shade}`],
    ["neutral", recipe.neutral],
    ["page", recipe.page],
    ["dark", recipe.dark]
  ];
}
function parseRecipeColor(value) {
  const match = value?.match(/^([a-z]+)-(\d+)$/);
  if (!match) return null;
  const shade = Number(match[2]);
  return isRecipeFamily(match[1]) && isShade(shade) ? { family: match[1], shade } : null;
}
function recipeFromParams(params) {
  const primary = parseRecipeColor(params.get("primary"));
  if (!primary) return null;
  const base = defaultRecipe(primary.family);
  const neutral = params.get("neutral") ?? "";
  const page = params.get("page");
  const dark53 = params.get("dark");
  return settled({
    primary,
    accent: parseRecipeColor(params.get("accent")) ?? base.accent,
    neutral: isRecipeFamily(neutral) ? neutral : base.neutral,
    page: page === "white" || page === "tinted" ? page : base.page,
    dark: dark53 === "soft" || dark53 === "deep" || dark53 === "coloured" ? dark53 : base.dark
  });
}
function suggestRecipeName(recipe) {
  const base = `${recipe.primary.family}-${recipe.accent.family}`;
  return recipe.neutral === defaultNeutral(recipe.primary.family) || recipe.neutral === recipe.primary.family || recipe.neutral === recipe.accent.family ? base : `${base}-${recipe.neutral}`;
}

// theme-preview-builder/src/mod.ts
var EXTRA_FAMILIES = {
  "info-blue-08": { ref: "infoBlue08", ramp: infoBlue08 },
  "info-blue-11": { ref: "infoBlue11", ramp: infoBlue11 }
};
var palette = {
  ...colors,
  ...Object.fromEntries(
    Object.entries(EXTRA_FAMILIES).map(([name, { ramp: ramp2 }]) => [name, ramp2])
  )
};
function buildHexToNameMap(c, prefer = []) {
  const map = /* @__PURE__ */ new Map();
  const families = [...prefer.filter((family) => family in c), ...Object.keys(c)];
  for (const family of families) {
    const value = c[family];
    if (typeof value === "string") {
      map.set(value.toLowerCase(), family);
    } else {
      for (const [shade, hex] of Object.entries(value)) {
        if (!map.has(hex.toLowerCase())) {
          map.set(hex.toLowerCase(), `${family}-${shade}`);
        }
      }
    }
  }
  return map;
}
function parseAlphaValue(v) {
  const m = v.match(/color-mix\(in srgb,\s*(#[0-9a-fA-F]+)\s+(\d+)%,\s*transparent\)/);
  if (m) return { hex: m[1], percent: parseInt(m[2], 10) };
  const c = parseColor(v);
  if (!c || c.a >= 1) return null;
  return { hex: formatColor({ ...c, a: 1 }), percent: Math.round(c.a * 100) };
}
function buildAlphaValue(hex, percent) {
  return rgba(hex, percent / 100);
}
function hexForSelection(c, family, shade) {
  const fam = c[family];
  if (typeof fam === "string") return fam;
  if (fam && shade !== null) return fam[String(shade)] ?? null;
  return null;
}
function selectionForHex(hex, hexToName) {
  const name = hexToName.get(hex.toLowerCase());
  if (!name) return null;
  if (name === "black" || name === "white") {
    return { family: name, shade: null };
  }
  const idx = name.lastIndexOf("-");
  return {
    family: name.substring(0, idx),
    shade: parseInt(name.substring(idx + 1), 10)
  };
}
function hexRef(hex, hexToName) {
  const sel = selectionForHex(hex, hexToName);
  if (!sel) return `"${hex}"`;
  if (sel.shade === null) return `colors.${sel.family}`;
  const extra = EXTRA_FAMILIES[sel.family];
  return `${extra ? extra.ref : `colors.${sel.family}`}[${sel.shade}]`;
}
function colorRef(value, hexToName) {
  const alpha = parseAlphaValue(value);
  if (alpha) return `rgba(${hexRef(alpha.hex, hexToName)}, ${alpha.percent / 100})`;
  return hexRef(value, hexToName);
}
function singleColorToTs(val, hexToName) {
  if (typeof val === "string") return colorRef(val, hexToName);
  const parts = [];
  parts.push(`DEFAULT: ${colorRef(val.DEFAULT, hexToName)}`);
  if (val.hover) parts.push(`hover: ${colorRef(val.hover, hexToName)}`);
  if (val.active) {
    parts.push(`active: ${colorRef(val.active, hexToName)}`);
  }
  return `{
					${parts.join(",\n					")},
				}`;
}
function flippedThemeToTypeScript(sourceName) {
  const file = sourceName.replace(/([A-Z])/g, "-$1").toLowerCase();
  return `import { flipThemeSchema } from "../flip.ts";
import type { ThemeSchema } from "../types.ts";
import ${sourceName} from "./${file}.ts";

const theme: ThemeSchema = flipThemeSchema(${sourceName});

export default theme;
`;
}
function themeToTypeScript(schema, hexToName) {
  function modeToTs(mode) {
    const s = mode === "light" ? schema.light : schema.dark;
    if (!s) return "";
    const intentLines = [];
    for (const [key, pair] of Object.entries(s.colors.intent)) {
      const parts = [
        `DEFAULT: ${colorRef(pair.DEFAULT, hexToName)}`,
        `foreground: ${colorRef(pair.foreground, hexToName)}`
      ];
      intentLines.push(
        `			${key}: {
				${parts.join(",\n				")},
			}`
      );
    }
    const pairedLines = [];
    for (const [key, pair] of Object.entries(s.colors.role.paired)) {
      const parts = [
        `DEFAULT: ${colorRef(pair.DEFAULT, hexToName)}`,
        `foreground: ${colorRef(pair.foreground, hexToName)}`
      ];
      const qkey = key.includes("-") ? `"${key}"` : key;
      pairedLines.push(
        `				${qkey}: {
					${parts.join(
          ",\n					"
        )},
				}`
      );
    }
    const singleLines = [];
    for (const [key, val] of Object.entries(s.colors.role.single)) {
      singleLines.push(`				${key}: ${singleColorToTs(val, hexToName)}`);
    }
    return `const ${mode} = {
	colors: {
		intent: {
${intentLines.join(",\n")},
		},
		role: {
			paired: {
${pairedLines.join(",\n")},
			},
			single: {
${singleLines.join(",\n")},
			},
		},
	},
};`;
  }
  const lightTs = modeToTs("light");
  const darkTs = schema.dark ? modeToTs("dark") : "";
  const extraImports = Object.values(EXTRA_FAMILIES).filter(({ ref }) => `${lightTs}${darkTs}`.includes(`${ref}[`)).map(({ ref }) => `import { ${ref} } from "./_info.ts";
`).join("");
  let out = `import type { ThemeSchema } from "../types.ts";
import { colors } from "../colors.ts";
import { rgba } from "../color.ts";
${extraImports}
${lightTs}
`;
  if (darkTs) {
    out += `
${darkTs}
`;
  }
  out += `
const theme: ThemeSchema = { light${schema.dark ? ", dark" : ""} };

export default theme;
`;
  return out;
}
export {
  CHROMATIC_FAMILIES,
  CONTRAST_GROUPS,
  CONTRAST_LEVEL_LABELS,
  MAX_UPDATE_DEPTH,
  NEUTRAL_FAMILIES,
  accentOptions,
  applyBindings,
  buildAlphaValue,
  buildHexToNameMap,
  buildRecipeTheme,
  checkThemeContrast,
  colors,
  computed,
  createView,
  delegate,
  enhance,
  flipThemeSchema,
  flippedThemeToTypeScript,
  formatRatio,
  fromTemplate,
  generateCssTokens,
  hexForSelection,
  loadComponent,
  loadTemplates,
  mount,
  observable,
  palette,
  parseAlphaValue,
  reactTo,
  recipeFromParams,
  recipeFromTheme,
  recipeToParams,
  refs,
  resolveAssetUrl,
  selectionForHex,
  suggestRecipeName,
  textGrey,
  themeToTypeScript,
  mod_exports as themes,
  toCssString,
  withAccentFamily,
  withNeutralFamily,
  withPrimaryFamily
};
