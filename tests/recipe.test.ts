import assert from "node:assert/strict";
import { test } from "node:test";
import { URLSearchParams } from "node:url";
import { evaluateColorExpression, type Rgba, srgbToOklab } from "../src/color.ts";
import { colors } from "../src/colors.ts";
import { generateCssTokens, generateThemeCss } from "../src/generate.ts";
import { lintThemeSchema } from "../src/lint.ts";
import { infoBlue08, infoBlue11 } from "../src/themes/_info.ts";
import { bundledThemes } from "../src/themes/mod.ts";
import type { ThemeSchema } from "../src/types.ts";
import {
	accentOptions,
	buildRecipeTheme,
	CHROMATIC_FAMILIES,
	DARK_FILL_CONTRAST,
	defaultAccentFamily,
	defaultRecipe,
	defaultShade,
	FILL_LABEL_CONTRAST,
	isNeutralFamily,
	MIN_SEMANTIC_DISTANCE,
	MIN_SURFACE_DISTANCE,
	NEUTRAL_FAMILIES,
	type Recipe,
	type RecipeFamily,
	recipeFromParams,
	recipeFromTheme,
	recipeToParams,
	SHADES,
	suggestRecipeName,
	TEXT_CONTRAST,
	textGrey,
	withAccentFamily,
	withNeutralFamily,
	withPrimaryFamily,
} from "../theme-preview-builder/src/recipe.ts";

// The preview builder derives a whole theme from five choices (a recipe). The promise is
// that every recipe gives a sound theme, so these tests build every combination of
// families, on grey and on coloured surfaces, and every shade of every family, and check
// each result: it lints clean and generates, its text and labels hold their contrast, its
// semantic colours stay apart from each other, from `info` and from the brand, its
// intent fills stand out from the surfaces (or the builder says which could not), and it
// is made of palette colours only, so it exports by name.

const FAMILIES: RecipeFamily[] = [...CHROMATIC_FAMILIES, ...NEUTRAL_FAMILIES];
const PAGES = ["white", "tinted"] as const;
/** The dark pages a surface family offers: `coloured` only under a colour. */
const darksOf = (neutral: RecipeFamily): Recipe["dark"][] =>
	isNeutralFamily(neutral) ? ["soft", "deep"] : ["soft", "deep", "coloured"];
/** How many (page, dark) settings {@link FAMILIES} offer as surfaces, summed. */
const SURFACE_SETTINGS = FAMILIES.reduce(
	(n, f) => n + PAGES.length * darksOf(f).length,
	0,
);
/** The surface families the shade sweep runs on: three greys, three colours. */
const SHADE_SWEEP_NEUTRALS = [
	"slate",
	"neutral",
	"stone",
	"amber",
	"teal",
	"rose",
] as const;
const MODES = ["light", "dark"] as const;
const SEMANTIC = ["destructive", "warning", "success"] as const;
const BRAND = ["primary", "accent"] as const;

/** `info` rules of the bundled themes (AGENTS.md, convention 16). */
const MIN_INFO_SEMANTIC_DISTANCE = 0.1;
const MIN_INFO_NEUTRAL_DISTANCE = 0.05;

/**
 * Parsed colours and what the checks read off them, kept: the sweep reads the same few
 * hundred values a hundred thousand times.
 */
const PARSED = new Map<string, Rgba>();
const OKLAB = new Map<string, [number, number, number]>();
const LUMINANCE = new Map<string, number>();
const NAMED = new Map<string, boolean>();

function rgb(value: string): Rgba {
	let parsed = PARSED.get(value);
	if (!parsed) {
		parsed = evaluateColorExpression(value) ?? undefined;
		if (!parsed) assert.fail(`not a literal colour: ${value}`);
		PARSED.set(value, parsed);
	}
	return parsed;
}

function oklab(value: string): [number, number, number] {
	let lab = OKLAB.get(value);
	if (!lab) {
		const { r, g, b } = rgb(value);
		lab = srgbToOklab(r, g, b);
		OKLAB.set(value, lab);
	}
	return lab;
}

/** Euclidean distance in OKLab, as `lintThemeSchema` measures fills. */
function deltaEOK(x: string, y: string): number {
	const [l1, a1, b1] = oklab(x);
	const [l2, a2, b2] = oklab(y);
	return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

function luminance(value: string): number {
	let y = LUMINANCE.get(value);
	if (y === undefined) {
		const { r, g, b } = rgb(value);
		const lin = (c: number) =>
			c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
		y = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
		LUMINANCE.set(value, y);
	}
	return y;
}

/** WCAG 2 contrast ratio. */
function contrast(x: string, y: string): number {
	const p = luminance(x);
	const q = luminance(y);
	return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05);
}

/** Opaque hex → the name a theme file spells it by. */
const NAMES = new Map<string, string>();
for (const [family, value] of Object.entries({ ...colors, infoBlue08, infoBlue11 })) {
	for (const [shade, hex] of Object.entries(
		typeof value === "string" ? { "": value } : value,
	)) {
		// the first name wins, as in the builder's own reverse lookup
		if (!NAMES.has(hex)) NAMES.set(hex, shade ? `${family}-${shade}` : family);
	}
}

/** The opaque colour under a value: a hex as it is, `rgba()` without its alpha. */
function opaqueHex(value: string): string {
	const { r, g, b } = rgb(value);
	const hex = [r, g, b].map((c) =>
		Math.round(c * 255)
			.toString(16)
			.padStart(2, "0"),
	);
	return `#${hex.join("")}`;
}

/** Whether a value is a palette colour or an `info` blue, whatever its alpha. */
function isNamed(value: string): boolean {
	let known = NAMED.get(value);
	if (known === undefined) {
		known = NAMES.has(opaqueHex(value));
		NAMED.set(value, known);
	}
	return known;
}

/** Every colour value of a mode that has no name, with the path it sits at. */
function unnamed(node: unknown, path: string): [string, string][] {
	if (typeof node === "string") return isNamed(node) ? [] : [[path, node]];
	const found: [string, string][] = [];
	for (const key in node as Record<string, unknown>) {
		const value = (node as Record<string, unknown>)[key];
		// the path is only spelled out for a value that fails
		if (typeof value === "string" ? !isNamed(value) : true) {
			found.push(...unnamed(value, `${path}.${key}`));
		}
	}
	return found;
}

/**
 * A recipe with its two brand colours as hexes. The palette carries two hexes under
 * more than one name (`zinc-50` = `neutral-50` = `mauve-50`, `stone-950` =
 * `taupe-950`), and a theme read back cannot tell which name it was built from.
 */
const painted = (r: Recipe): unknown => ({
	...r,
	primary: colors[r.primary.family][r.primary.shade],
	accent: colors[r.accent.family][r.accent.shade],
});

const key = (r: Recipe): string =>
	`${r.primary.family}-${r.primary.shade} / ${r.accent.family}-${r.accent.shade} / ` +
	`${r.neutral} / ${r.page} / ${r.dark}`;

/** One list of failures per property, filled by {@link check} over both sweeps. */
const failures = {
	lint: [] as string[],
	generate: [] as string[],
	text: [] as string[],
	label: [] as string[],
	darkFill: [] as string[],
	semantic: [] as string[],
	info: [] as string[],
	brand: [] as string[],
	surface: [] as string[],
	findings: [] as string[],
	palette: [] as string[],
	params: [] as string[],
	derive: [] as string[],
};
let checked = 0;

function check(recipe: Recipe): void {
	checked++;
	const at = key(recipe);
	const { theme, findings } = buildRecipeTheme(recipe);
	const dark = theme.dark;
	if (!dark) {
		failures.generate.push(`${at}: no dark mode`);
		return;
	}

	for (const f of lintThemeSchema(theme)) failures.lint.push(`${at}: ${f.message}`);

	// the two kinds of finding: a semantic colour beside the brand, a fill on a surface
	const beside = findings.filter((f) => f.against !== "surface");
	const onSurface = findings.filter((f) => f.against === "surface");
	for (const f of findings) {
		const limit =
			f.against === "surface" ? MIN_SURFACE_DISTANCE : MIN_SEMANTIC_DISTANCE;
		if (!(f.distance < limit)) {
			failures.findings.push(`${at}: ${f.intent} reported at ΔE_OK ${f.distance}`);
		}
	}

	for (const mode of MODES) {
		const schema = mode === "light" ? theme.light : dark;
		const where = `${at} [${mode}]`;
		try {
			generateCssTokens(schema, "x", mode);
		} catch (e) {
			failures.generate.push(`${where}: ${String(e)}`);
			continue;
		}
		const { intent, role } = schema.colors;
		const info = intent.info;
		if (!info) {
			failures.info.push(`${where}: no info`);
			continue;
		}

		// text on every surface, and the plain foreground on the page and in an input
		for (const [name, pair] of Object.entries(role.paired)) {
			const ratio = contrast(pair.DEFAULT, pair.foreground);
			if (ratio < TEXT_CONTRAST) {
				failures.text.push(`${where}: ${name} text ${ratio.toFixed(2)}:1`);
			}
		}
		const foreground = String(role.single.foreground);
		const input = role.single.input;
		const inputFill = typeof input === "string" ? input : input.DEFAULT;
		for (const [name, fill] of [
			["page", role.paired.background.DEFAULT],
			["input", inputFill],
		]) {
			const ratio = contrast(fill, foreground);
			if (ratio < TEXT_CONTRAST) {
				failures.text.push(
					`${where}: foreground on ${name} ${ratio.toFixed(2)}:1`,
				);
			}
		}

		// the label on every intent fill
		for (const [name, pair] of Object.entries(intent)) {
			const ratio = contrast(pair.DEFAULT, pair.foreground);
			if (ratio < FILL_LABEL_CONTRAST) {
				failures.label.push(`${where}: ${name} label ${ratio.toFixed(2)}:1`);
			}
		}

		// a coloured brand fill does not sink into the dark page
		if (mode === "dark") {
			for (const brand of BRAND) {
				if (isNeutralFamily(recipe[brand].family)) continue;
				const ratio = contrast(
					intent[brand].DEFAULT,
					role.paired.background.DEFAULT,
				);
				if (ratio < DARK_FILL_CONTRAST) {
					failures.darkFill.push(
						`${where}: ${brand} ${ratio.toFixed(2)}:1 on the page`,
					);
				}
			}
		}

		// the three semantic colours stay apart from each other
		for (const [i, x] of SEMANTIC.entries()) {
			for (const y of SEMANTIC.slice(i + 1)) {
				const distance = deltaEOK(intent[x].DEFAULT, intent[y].DEFAULT);
				if (distance < MIN_SEMANTIC_DISTANCE) {
					failures.semantic.push(
						`${where}: ${x} / ${y} ΔE_OK ${distance.toFixed(3)}`,
					);
				}
			}
		}

		// `info` keeps the bundled themes' distances and its 3:1 label
		for (const name of SEMANTIC) {
			const distance = deltaEOK(info.DEFAULT, intent[name].DEFAULT);
			if (distance < MIN_INFO_SEMANTIC_DISTANCE) {
				failures.info.push(
					`${where}: info / ${name} ΔE_OK ${distance.toFixed(3)}`,
				);
			}
		}
		const grey = deltaEOK(info.DEFAULT, role.paired.muted.foreground);
		if (grey < MIN_INFO_NEUTRAL_DISTANCE) {
			failures.info.push(
				`${where}: info / muted.foreground ΔE_OK ${grey.toFixed(3)}`,
			);
		}

		// an intent fill on a surface layer either stands out from it, or the builder has
		// said so
		for (const [name, pair] of Object.entries(intent)) {
			if (onSurface.some((f) => f.intent === name && f.mode === mode)) continue;
			for (const [layer, under] of Object.entries(role.paired)) {
				const distance = deltaEOK(pair.DEFAULT, under.DEFAULT);
				if (distance < MIN_SURFACE_DISTANCE) {
					failures.surface.push(
						`${where}: ${name} on ${layer} ΔE_OK ${distance.toFixed(3)}, not reported`,
					);
				}
			}
		}

		// a semantic colour beside a brand colour is either clearly another colour, or
		// the builder has said so
		for (const name of SEMANTIC) {
			if (beside.some((f) => f.intent === name)) continue;
			for (const brand of BRAND) {
				const distance = deltaEOK(intent[name].DEFAULT, intent[brand].DEFAULT);
				if (distance < MIN_SEMANTIC_DISTANCE) {
					failures.brand.push(
						`${where}: ${name} / ${brand} ΔE_OK ${distance.toFixed(3)}, not reported`,
					);
				}
			}
		}

		// palette colours only, so the theme exports by name
		for (const [path, value] of unnamed(schema, mode)) {
			failures.palette.push(`${at}: ${path} = ${value}`);
		}
	}

	// the same hue reads as the same colour at any shade: a semantic intent never takes a
	// brand family unreported
	for (const name of SEMANTIC) {
		if (beside.some((f) => f.intent === name)) continue;
		const family = NAMES.get(theme.light.colors.intent[name].DEFAULT)?.split("-")[0];
		for (const brand of BRAND) {
			if (family === recipe[brand].family) {
				failures.brand.push(
					`${at}: ${name} is drawn in the ${brand}'s own family`,
				);
			}
		}
	}

	// the recipe survives its URL form, and can be read back from the theme it built
	const viaParams = recipeFromParams(new URLSearchParams(recipeToParams(recipe)));
	if (JSON.stringify(viaParams) !== JSON.stringify(recipe)) {
		failures.params.push(`${at} came back as ${JSON.stringify(viaParams)}`);
	}
	const derived = recipeFromTheme(theme);
	if (
		!derived ||
		JSON.stringify(painted(derived)) !== JSON.stringify(painted(recipe))
	) {
		failures.derive.push(`${at} came back as ${JSON.stringify(derived)}`);
	}
}

// Sweep 1: every pair of families at its default shades, on every surface family, grey
// and coloured, and every page.
for (const primary of FAMILIES) {
	for (const accent of FAMILIES) {
		for (const neutral of FAMILIES) {
			for (const page of PAGES) {
				for (const dark of darksOf(neutral)) {
					check({
						primary: {
							family: primary,
							shade: defaultShade("primary", primary),
						},
						accent: { family: accent, shade: defaultShade("accent", accent) },
						neutral,
						page,
						dark,
					});
				}
			}
		}
	}
}

// Sweep 2: every shade of every family, as the primary and as the accent.
for (const family of FAMILIES) {
	for (const shade of SHADES) {
		for (const neutral of SHADE_SWEEP_NEUTRALS) {
			for (const page of PAGES) {
				for (const dark of darksOf(neutral)) {
					const base = { ...defaultRecipe(family), neutral, page, dark };
					check({ ...base, primary: { family, shade } });
					const other = base.accent.family;
					check({
						...base,
						primary: { family: other, shade: defaultShade("primary", other) },
						accent: { family, shade },
					});
				}
			}
		}
	}
}

function assertNone(list: string[], what: string): void {
	const distinct = [...new Set(list)];
	assert.ok(
		!distinct.length,
		`${distinct.length} recipe(s) ${what}:\n  ${distinct.slice(0, 25).join("\n  ")}`,
	);
}

test("recipes: the sweep covered every family pair and every shade", () => {
	const pairs = FAMILIES.length ** 2 * SURFACE_SETTINGS;
	const shadeSettings = SHADE_SWEEP_NEUTRALS.reduce(
		(n, f) => n + PAGES.length * darksOf(f).length,
		0,
	);
	const shades = FAMILIES.length * SHADES.length * shadeSettings * 2;
	assert.equal(checked, pairs + shades);
});

test("recipes: every theme passes lintThemeSchema and generates, in both modes", () => {
	assertNone(failures.lint, "with a lint finding");
	assertNone(failures.generate, "that did not generate");
});

test(`recipes: text reaches ${TEXT_CONTRAST}:1 on every surface, page and input`, () => {
	assertNone(failures.text, "with weak text");
});

test(`recipes: the label on every intent fill reaches ${FILL_LABEL_CONTRAST}:1`, () => {
	assertNone(failures.label, "with a weak label");
});

test(`recipes: a coloured brand fill reaches ${DARK_FILL_CONTRAST}:1 on the dark page`, () => {
	assertNone(failures.darkFill, "whose brand sinks into the dark page");
});

test("recipes: destructive, warning and success stay apart from each other", () => {
	assertNone(failures.semantic, "with two semantic colours alike");
});

test("recipes: info keeps the bundled themes' distances", () => {
	assertNone(failures.info, "with an info too close to another colour");
});

test("recipes: a semantic colour close to the brand is always reported", () => {
	assertNone(failures.brand, "with an unreported collision");
	assertNone(failures.findings, "with a finding above the threshold");
});

test("recipes: an intent fill close to a surface layer is always reported", () => {
	assertNone(failures.surface, "with a fill that sinks into a surface, unreported");
});

test("recipes: every colour is a palette colour or an info blue", () => {
	assertNone(failures.palette, "with a colour that has no name");
});

test("recipes: a recipe survives its URL parameters and is read back from its theme", () => {
	assertNone(failures.params, "changed by the URL round trip");
	assertNone(failures.derive, "not read back from the built theme");
});

test("recipes: a built theme makes a complete stylesheet", () => {
	const css = generateThemeCss(buildRecipeTheme(defaultRecipe("blue")).theme, "x");
	assert.match(css, /--x-color-primary:\s+#2563eb;/);
	assert.match(css, /--x-color-info:\s+#57709f;/);
	assert.match(css, /@supports not \(color: color-mix\(in oklab, red, blue\)\)/);
});

// ── the rules, by example ───────────────────────────────────────────────────

/** `intent → palette name` for one mode of a built recipe. */
function intents(
	recipe: Recipe,
	mode: "light" | "dark" = "light",
): Record<string, string> {
	const schema = buildRecipeTheme(recipe).theme[mode];
	if (!schema) assert.fail("no such mode");
	return Object.fromEntries(
		Object.entries(schema.colors.intent).map(([name, pair]) => [
			name,
			NAMES.get(pair.DEFAULT) ?? pair.DEFAULT,
		]),
	);
}

test("defaultRecipe: a primary alone gives a complete recipe", () => {
	assert.deepEqual(defaultRecipe("blue"), {
		primary: { family: "blue", shade: 600 },
		accent: { family: "yellow", shade: 500 },
		neutral: "neutral",
		page: "white",
		dark: "soft",
	});
	// a grey primary takes its own family for the surfaces and its undertone as accent
	assert.deepEqual(defaultRecipe("slate"), {
		primary: { family: "slate", shade: 800 },
		accent: { family: "blue", shade: 500 },
		neutral: "slate",
		page: "white",
		dark: "soft",
	});
});

test("defaultAccentFamily: never one the builder would mark, for any primary", () => {
	for (const primary of FAMILIES) {
		const recipe = defaultRecipe(primary);
		const option = accentOptions(recipe)
			.flatMap((g) => g.options)
			.find((o) => o.family === recipe.accent.family);
		assert.equal(option?.status, "ok", `${primary} → ${recipe.accent.family}`);
	}
	// red is cyan's exact opposite, but would leave `destructive` beside it
	assert.equal(defaultAccentFamily("cyan"), "orange");
});

test("semantic colours move away from the brand", () => {
	const blueAmber = withAccentFamily(defaultRecipe("blue"), "amber");
	assert.equal(intents(blueAmber).warning, "orange-500");
	// one step apart amber and orange meet, so dark mode takes the darker orange
	assert.equal(intents(blueAmber, "dark").accent, "amber-500");
	assert.equal(intents(blueAmber, "dark").warning, "orange-500");
	assert.deepEqual(buildRecipeTheme(blueAmber).findings, []);

	assert.equal(intents(defaultRecipe("emerald")).success, "lime-600");
	assert.equal(intents(defaultRecipe("teal")).success, "green-600");
	assert.equal(intents(defaultRecipe("pink")).destructive, "red-600");

	// untouched where the brand is nowhere near
	assert.deepEqual(
		SEMANTIC.map((name) => intents(defaultRecipe("violet"))[name]),
		["red-600", "amber-500", "emerald-600"],
	);
	assert.deepEqual(
		SEMANTIC.map((name) => intents(defaultRecipe("violet"), "dark")[name]),
		["red-500", "amber-400", "emerald-500"],
	);
});

test("a brand in a semantic hue is reported, and the furthest colour is used", () => {
	const { findings } = buildRecipeTheme(defaultRecipe("red"));
	assert.equal(findings.length, 1);
	const [finding] = findings;
	if (finding.against === "surface") assert.fail("a surface finding");
	assert.equal(finding.intent, "destructive");
	assert.equal(finding.family, "rose");
	assert.equal(finding.against, "primary");
	assert.match(finding.message, /^destructive is rose, close to the primary \(red\)\./);
	assert.equal(intents(defaultRecipe("red")).destructive, "rose-600");

	// the shade does not hide it: a dark green brand and a mid green success are one hue
	const darkGreen: Recipe = {
		...defaultRecipe("emerald"),
		primary: { family: "emerald", shade: 900 },
	};
	assert.notEqual(intents(darkGreen).success.split("-")[0], "emerald");
});

test("dark mode: a colour goes lighter until it shows, a grey flips", () => {
	assert.equal(intents(defaultRecipe("blue"), "dark").primary, "blue-500");
	const navy: Recipe = {
		...defaultRecipe("blue"),
		primary: { family: "blue", shade: 900 },
	};
	assert.equal(intents(navy, "dark").primary, "blue-600");
	assert.equal(intents(defaultRecipe("zinc"), "dark").primary, "zinc-200");
});

test("labels: white where it reaches 3:1, otherwise black", () => {
	const theme = buildRecipeTheme(defaultRecipe("blue")).theme;
	assert.equal(theme.light.colors.intent.primary.foreground, colors.white);
	assert.equal(theme.light.colors.intent.accent.foreground, colors.black); // yellow-500
	assert.equal(theme.light.colors.intent.warning.foreground, colors.black); // orange-500
});

test("surfaces: the two page options and the muted text step", () => {
	const base = defaultRecipe("blue");
	const n = colors.neutral;
	const paired = (recipe: Recipe, mode: "light" | "dark") => {
		const schema = buildRecipeTheme(recipe).theme[mode];
		if (!schema) assert.fail("no such mode");
		return Object.values(schema.colors.role.paired).map((p) => [
			p.DEFAULT,
			p.foreground,
		]);
	};
	// muted text is 600, not the 500 most bundled themes use: 500 on the muted fill is
	// about 4.4:1
	assert.deepEqual(paired(base, "light"), [
		[colors.white, n[900]],
		[n[100], n[600]],
		[n[200], n[900]],
		[n[300], n[900]],
	]);
	assert.deepEqual(paired({ ...base, page: "tinted" }, "light")[0], [n[50], n[900]]);
	assert.deepEqual(paired(base, "dark"), [
		[n[900], n[50]],
		[n[800], n[400]],
		[n[700], n[300]],
		[n[600], n[200]],
	]);
	// 500 on the 900 fill is under 4:1, so the deep ladder's muted text is 400 too
	assert.deepEqual(paired({ ...base, dark: "deep" }, "dark"), [
		[n[950], n[50]],
		[n[900], n[400]],
		[n[800], n[400]],
		[n[700], n[300]],
	]);

	const single = (recipe: Recipe, mode: "light" | "dark") =>
		buildRecipeTheme(recipe).theme[mode]?.colors.role.single;
	assert.deepEqual(single(base, "light")?.input, {
		DEFAULT: colors.white,
		hover: n[50],
	});
	assert.deepEqual(single(base, "dark")?.input, { DEFAULT: n[900], hover: n[800] });
	assert.deepEqual(single({ ...base, dark: "deep" }, "dark")?.input, {
		DEFAULT: n[950],
		hover: n[900],
	});
});

test("textGrey: a colour's text is written in the grey nearest its hue", () => {
	assert.deepEqual(
		Object.fromEntries(CHROMATIC_FAMILIES.map((f) => [f, textGrey(f)])),
		{
			red: "taupe",
			orange: "taupe",
			amber: "stone",
			yellow: "olive",
			lime: "olive",
			green: "olive",
			emerald: "mist",
			teal: "mist",
			cyan: "mist",
			sky: "slate",
			blue: "slate",
			indigo: "zinc",
			violet: "zinc",
			purple: "zinc",
			fuchsia: "mauve",
			pink: "mauve",
			rose: "taupe",
		},
	);
	for (const grey of NEUTRAL_FAMILIES) assert.equal(textGrey(grey), grey);
});

test("coloured surfaces: the colour tints light mode, its grey carries the text", () => {
	const base: Recipe = { ...defaultRecipe("violet"), neutral: "orange" };
	const o = colors.orange;
	const t = colors.taupe;
	const role = (recipe: Recipe, mode: "light" | "dark") => {
		const schema = buildRecipeTheme(recipe).theme[mode];
		if (!schema) assert.fail("no such mode");
		return schema.colors.role;
	};
	const paired = (recipe: Recipe, mode: "light" | "dark") =>
		Object.values(role(recipe, mode).paired).map((p) => [p.DEFAULT, p.foreground]);

	// on a white page the layers start a step lighter than a grey's, which weighs the
	// same; a tinted page takes the full ladder
	assert.deepEqual(paired(base, "light"), [
		[colors.white, t[900]],
		[o[50], t[500]],
		[o[100], t[900]],
		[o[200], t[900]],
	]);
	assert.deepEqual(paired({ ...base, page: "tinted" }, "light"), [
		[o[50], t[900]],
		[o[100], t[600]],
		[o[200], t[900]],
		[o[300], t[900]],
	]);
	assert.deepEqual(role(base, "light").single.input, {
		DEFAULT: colors.white,
		hover: o[50],
	});
	assert.equal(role(base, "light").single.foreground, t[900]);

	// a soft or deep dark page is the dark mode of the grey itself, for every colour
	for (const neutral of CHROMATIC_FAMILIES) {
		for (const dark of ["soft", "deep"] as const) {
			assert.deepEqual(
				buildRecipeTheme({ ...base, neutral, dark }).theme.dark,
				buildRecipeTheme({ ...base, neutral: textGrey(neutral), dark }).theme
					.dark,
				`${neutral} / ${dark}`,
			);
		}
	}

	// a coloured dark page is the colour's own dark end, which is lighter than a
	// grey's, so the text sits further up
	const coloured: Recipe = { ...base, dark: "coloured" };
	assert.deepEqual(paired(coloured, "dark"), [
		[o[950], t[50]],
		[o[900], t[300]],
		[o[800], t[300]],
		[o[700], t[100]],
	]);
	assert.deepEqual(role(coloured, "dark").single.input, {
		DEFAULT: o[950],
		hover: o[900],
	});

	// only a colour has one: under a grey it is the deep page, the same steps
	assert.deepEqual(
		buildRecipeTheme({ ...base, neutral: "stone", dark: "coloured" }).theme,
		buildRecipeTheme({ ...base, neutral: "stone", dark: "deep" }).theme,
	);
	assert.equal(withNeutralFamily(coloured, "stone").dark, "deep");
	assert.equal(withNeutralFamily(coloured, "rose").dark, "coloured");
	assert.equal(withNeutralFamily(base, "rose").dark, "soft");
});

test("an intent fill that sinks into a surface is reported", () => {
	const onSurface = (recipe: Recipe) =>
		buildRecipeTheme(recipe).findings.filter((f) => f.against === "surface");

	// a grey ladder is far from every colour
	for (const primary of FAMILIES) {
		assert.deepEqual(onSurface(defaultRecipe(primary)), [], primary);
	}

	// a yellow button on the deepest layer of a fully orange-tinted page
	assert.deepEqual(onSurface({ ...defaultRecipe("blue"), neutral: "orange" }), []);
	const orange: Recipe = {
		...defaultRecipe("blue"),
		neutral: "orange",
		page: "tinted",
	};
	assert.deepEqual(
		onSurface(orange).map(({ distance, ...rest }) => rest),
		[
			{
				intent: "accent",
				against: "surface",
				mode: "light",
				layer: "surface-1",
				message:
					"In light mode accent (yellow-500) is hard to see on the surface-1 layer (orange-300).",
			},
		],
	);
	// ...which the accent step marks, as it marks a semantic colour beside the accent
	const yellow = accentOptions(orange)
		.flatMap((g) => g.options)
		.find((o) => o.family === "yellow");
	assert.equal(yellow?.status, "caution");
	assert.deepEqual(onSurface(withAccentFamily(orange, "pink")), []);

	// a brand colour that is a step of the surfaces' own family, in both modes
	const grey: Recipe = {
		...defaultRecipe("neutral"),
		primary: { family: "neutral", shade: 200 },
	};
	assert.deepEqual(
		onSurface(grey).map((f) => f.message),
		[
			"In light mode primary (neutral-200) is hard to see on the surface layer (neutral-200).",
			"In dark mode primary (neutral-800) is hard to see on the muted layer (neutral-800).",
		],
	);
});

test("border and ring follow the bundled themes' conventions", () => {
	const { light, dark } = buildRecipeTheme(defaultRecipe("blue")).theme;
	assert.deepEqual(light.colors.role.single.border, {
		DEFAULT: "rgba(23, 23, 23, 0.15)",
	});
	assert.equal(light.colors.role.single.ring, "rgba(37, 99, 235, 0.2)");
	assert.equal(dark?.colors.role.single.ring, "rgba(59, 130, 246, 0.25)");
});

test("withPrimaryFamily: defaults follow the new primary, choices stay", () => {
	assert.deepEqual(withPrimaryFamily(null, "blue"), defaultRecipe("blue"));

	// nothing was chosen: the accent and the surfaces follow
	assert.deepEqual(
		withPrimaryFamily(defaultRecipe("blue"), "red"),
		defaultRecipe("red"),
	);
	assert.deepEqual(
		withPrimaryFamily(defaultRecipe("blue"), "stone"),
		defaultRecipe("stone"),
	);

	// a chosen accent, shade and neutral stay
	const chosen: Recipe = {
		...defaultRecipe("blue"),
		primary: { family: "blue", shade: 700 },
		accent: { family: "pink", shade: 400 },
		neutral: "stone",
	};
	assert.deepEqual(withPrimaryFamily(chosen, "teal"), {
		...chosen,
		primary: { family: "teal", shade: 700 },
	});

	// ...unless the accent can no longer be told from the primary
	assert.equal(
		withPrimaryFamily(chosen, "pink").accent.family,
		defaultAccentFamily("pink"),
	);

	// a shade does not carry over between a colour and a grey
	assert.deepEqual(withPrimaryFamily(chosen, "zinc").primary, {
		family: "zinc",
		shade: 800,
	});
	assert.deepEqual(withAccentFamily(chosen, "slate").accent, {
		family: "slate",
		shade: 600,
	});
});

test("accentOptions: grouped by hue distance, blocked only when indistinguishable", () => {
	const groups = accentOptions(defaultRecipe("blue"));
	assert.deepEqual(
		groups.map((g) => g.id),
		["opposite", "apart", "near", "neighbour", "neutral"],
	);
	const families = (id: string) =>
		groups.find((g) => g.id === id)?.options.map((o) => o.family);
	assert.deepEqual(families("opposite"), ["yellow", "amber", "orange"]);
	assert.deepEqual(families("neighbour"), ["sky", "indigo"]);
	assert.deepEqual(families("neutral"), [...NEUTRAL_FAMILIES]);

	const all = groups.flatMap((g) => g.options);
	// every family but the primary's own is offered, nothing is hidden
	assert.equal(all.length, FAMILIES.length - 1);
	const status = (family: string) => all.find((o) => o.family === family)?.status;
	assert.equal(status("amber"), "ok");
	assert.equal(status("indigo"), "ok");
	assert.equal(status("red"), "caution");

	// red and rose are one colour to the eye
	const red = accentOptions(defaultRecipe("red")).flatMap((g) => g.options);
	assert.equal(red.find((o) => o.family === "rose")?.status, "blocked");
	// the primary's own collision is not held against every accent
	assert.equal(red.find((o) => o.family === "cyan")?.status, "ok");

	// a grey has no hue to relate to
	assert.deepEqual(
		accentOptions(defaultRecipe("slate")).map((g) => g.id),
		["any", "neutral"],
	);
});

test("recipeFromParams: primary is required, the rest falls back to defaults", () => {
	const get = (query: string) => recipeFromParams(new URLSearchParams(query));
	assert.equal(get(""), null);
	assert.equal(get("accent=amber-500"), null);
	assert.equal(get("primary=nope-600"), null);
	assert.equal(get("primary=blue-650"), null);
	assert.equal(get("primary=white"), null);
	assert.deepEqual(get("primary=blue-600"), defaultRecipe("blue"));
	assert.deepEqual(get("primary=blue-600&accent=x&neutral=nope&page=x&dark=x"), {
		...defaultRecipe("blue"),
	});
	// the surfaces may be a colour, and only then is the dark page `coloured`
	assert.deepEqual(get("primary=blue-600&neutral=teal&dark=coloured"), {
		...defaultRecipe("blue"),
		neutral: "teal",
		dark: "coloured",
	});
	assert.equal(get("primary=blue-600&neutral=slate&dark=coloured")?.dark, "deep");
	assert.deepEqual(
		get("primary=teal-700&accent=rose-400&neutral=stone&page=tinted&dark=deep"),
		{
			primary: { family: "teal", shade: 700 },
			accent: { family: "rose", shade: 400 },
			neutral: "stone",
			page: "tinted",
			dark: "deep",
		},
	);
	assert.equal(
		new URLSearchParams(recipeToParams(defaultRecipe("blue"))).toString(),
		"primary=blue-600&accent=yellow-500&neutral=neutral&page=white&dark=soft",
	);
});

test("recipeFromTheme: reads a palette theme's choices, refuses what a recipe cannot hold", () => {
	const themes: Record<string, ThemeSchema> = bundledThemes;
	assert.deepEqual(recipeFromTheme(themes.slateTealOcean), {
		primary: { family: "slate", shade: 700 },
		accent: { family: "teal", shade: 500 },
		neutral: "slate",
		page: "tinted",
		dark: "deep",
	});
	// surfaces in a colour, on a coloured dark page and on a grey one
	assert.deepEqual(recipeFromTheme(themes.peacock), {
		primary: { family: "teal", shade: 600 },
		accent: { family: "fuchsia", shade: 500 },
		neutral: "teal",
		page: "tinted",
		dark: "coloured",
	});
	const forest = recipeFromTheme(themes.emeraldAmberForest);
	assert.deepEqual(
		[forest?.neutral, forest?.page, forest?.dark],
		["amber", "tinted", "soft"],
	);
	// custom hexes
	assert.equal(recipeFromTheme(themes.watermelon), null);
	assert.equal(recipeFromTheme(themes.coralAmber), null);
	// most bundled themes are palette themes
	const readable = Object.values(themes).filter((t) => recipeFromTheme(t));
	assert.ok(
		readable.length >= 50,
		`${readable.length} of ${Object.keys(themes).length}`,
	);
	// and a schema without the parts is refused, not thrown on
	assert.equal(recipeFromTheme({} as ThemeSchema), null);
});

test("suggestRecipeName: the two brand families, plus a chosen neutral", () => {
	assert.equal(suggestRecipeName(defaultRecipe("blue")), "blue-yellow");
	assert.equal(
		suggestRecipeName({ ...defaultRecipe("blue"), neutral: "stone" }),
		"blue-yellow-stone",
	);
	assert.equal(
		suggestRecipeName({ ...defaultRecipe("blue"), neutral: "rose" }),
		"blue-yellow-rose",
	);
	assert.equal(suggestRecipeName(defaultRecipe("slate")), "slate-blue");
});
