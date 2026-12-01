/**
 * Text contrast of a theme, by WCAG 2: the colour pairs a theme's text is typically
 * read in, each measured as painted and graded against 3:1, 4.5:1 and 7:1.
 *
 * Authoring-time tooling, like the recipe beside it: the preview builder's Contrast
 * view, `pnpm run contrast:report` and the tests use it; it is never exported from
 * `src/mod.ts`, so it carries no semver weight. The ratio and the grades are WCAG's.
 * The list of pairs is a judgement about how the tokens are used, and it is the part
 * to change when that judgement does: see {@link CONTRAST_GROUPS}.
 *
 * What is graded is text only (WCAG 1.4.3 and 1.4.6). Non-text contrast (1.4.11, 3:1
 * for a field's outline or a focus ring) is left out on purpose: `border` is the
 * foreground at 15% in every bundled theme, at most 1.6:1 on the page, so that row
 * would be the same failure in every theme and say nothing about any of them.
 *
 * @module
 */

import { evaluateColorExpression, formatColor, type Rgba } from "../../src/color.ts";
import { generateCssTokens } from "../../src/generate.ts";
import type { ThemeSchema, TokenSchema } from "../../src/types.ts";

/**
 * How far a pair gets, best first:
 *
 * - `"AAA"`: 7:1 and up, enhanced contrast (1.4.6) for text of any size;
 * - `"AA"`: 4.5:1 and up, the minimum (1.4.3) for text of any size;
 * - `"AA-large"`: 3:1 and up, the minimum only for large text (24px, or 18.66px bold,
 *   and larger). A button label at 14 to 16px is not large text;
 * - `"fail"`: under 3:1, below the minimum at every size.
 *
 * WCAG has no contrast requirement at level A: text contrast starts at AA.
 */
export type ContrastLevel = "AAA" | "AA" | "AA-large" | "fail";

/** The levels, best first. */
export const CONTRAST_LEVELS: readonly ContrastLevel[] = [
	"AAA",
	"AA",
	"AA-large",
	"fail",
];

/** The ratio each level starts at. */
export const CONTRAST_THRESHOLDS: Record<ContrastLevel, number> = {
	AAA: 7,
	AA: 4.5,
	"AA-large": 3,
	fail: 0,
};

/** What a level is called on screen and in the report. */
export const CONTRAST_LEVEL_LABELS: Record<ContrastLevel, string> = {
	AAA: "AAA",
	AA: "AA",
	"AA-large": "AA large",
	fail: "Fail",
};

/** Which kind of pair a row is; see {@link CONTRAST_GROUPS}. */
export type ContrastGroupId = "layer" | "muted" | "fill" | "tint" | "page";

/**
 * The groups of pairs, in the order they are listed. Each is one way the tokens put
 * text on a colour:
 *
 * - `layer`: a fill layer's own text, `{layer}-foreground` on `{layer}`, and what is
 *   typed in a field, `foreground` on `input`;
 * - `muted`: `muted-foreground` on the other layers. It is the theme's secondary text
 *   colour, and it is used on the page and on cards far more than on `muted` itself;
 * - `fill`: the label of a solid button or badge, `{intent}-foreground` on `{intent}`;
 * - `tint`: an alert or a soft badge, `surface-{intent}-foreground` on
 *   `surface-{intent}`;
 * - `page`: coloured text on the page (a link, an outline button, an error under a
 *   field), `surface-{intent}-foreground` on `background`. The intent's own colour is a
 *   fill and is not graded as text: the generator derives the `surface-…-foreground`
 *   tokens for reading.
 *
 * Hover and active states are not measured: the list is the resting pairs. The generator
 * derives the states (a colour fill mixed 10% and 20% toward black in light mode, toward
 * white in dark), so they follow the resting pair, and in dark mode they lower the
 * contrast of a white label.
 */
export const CONTRAST_GROUPS: readonly {
	id: ContrastGroupId;
	title: string;
	note: string;
}[] = [
	{
		id: "layer",
		title: "Text on its own layer",
		note: "Body text on the page, on a card, in a field.",
	},
	{
		id: "muted",
		title: "Muted text on the other layers",
		note: "Captions, hints and table headers: the secondary text colour.",
	},
	{
		id: "fill",
		title: "Label on a colour fill",
		note: "Solid buttons and badges.",
	},
	{
		id: "tint",
		title: "Text on a tinted surface",
		note: "Alerts, callouts and soft badges.",
	},
	{
		id: "page",
		title: "Coloured text on the page",
		note: "Links, outline buttons, an error under a field.",
	},
];

/** One pair to measure: token names as the generator emits them, without `color-`. */
export type ContrastPair = {
	/** `"{text}/{on}"`, unique within a mode. */
	id: string;
	group: ContrastGroupId;
	/** The token the text is drawn in, e.g. `"muted-foreground"`. */
	text: string;
	/** The token it is drawn on, e.g. `"surface"`. */
	on: string;
};

/** A measured pair. */
export type ContrastResult = ContrastPair & {
	/** The mode it was measured in. */
	mode: "light" | "dark";
	/** The WCAG 2 contrast ratio, `1` to `21`; `null` when the pair cannot be measured. */
	ratio: number | null;
	/** `null` when the pair cannot be measured. */
	level: ContrastLevel | null;
	/** The text colour as painted (a translucent one blended over `onColor`), as hex. */
	textColor: string | null;
	/** The colour under the text as painted (a translucent one blended over the page). */
	onColor: string | null;
};

/** The totals of a list of results. */
export type ContrastSummary = {
	/** How many pairs were looked at, measured or not. */
	pairs: number;
	/** How many pairs sit at each level (a pair counts once, at the level it reaches). */
	counts: Record<ContrastLevel, number>;
	/** Pairs whose colours could not be read (`var()`, `currentColor`, a missing token). */
	unmeasured: number;
	/**
	 * The level every pair reaches, i.e. that of the weakest pair. `null` when a pair
	 * could not be measured, or there were none: a verdict needs every pair measured.
	 */
	level: ContrastLevel | null;
	/** The measured pair with the lowest ratio. */
	weakest: ContrastResult | null;
};

/** One mode's pairs and their totals. */
export type ModeContrast = { results: ContrastResult[]; summary: ContrastSummary };

/** A theme's contrast: each mode, and the totals over both. */
export type ThemeContrast = {
	light: ModeContrast;
	/** `null` for a theme without a dark mode. */
	dark: ModeContrast | null;
	summary: ContrastSummary;
};

/** The fill ladder. Extra `role.paired` keys are not measured: their use is unknown. */
const LAYERS = ["background", "muted", "surface", "surface-1"] as const;

/** Source-over onto an opaque backdrop, in gamma-encoded sRGB (how browsers paint). */
function over(top: Rgba, under: Rgba): Rgba {
	return {
		r: top.a * top.r + (1 - top.a) * under.r,
		g: top.a * top.g + (1 - top.a) * under.g,
		b: top.a * top.b + (1 - top.a) * under.b,
		a: 1,
	};
}

function luminance({ r, g, b }: Rgba): number {
	const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
	return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG 2 contrast ratio of two opaque colours. */
function contrast(x: Rgba, y: Rgba): number {
	const [hi, lo] = [luminance(x), luminance(y)].sort((p, q) => q - p);
	return (hi + 0.05) / (lo + 0.05);
}

/**
 * The level a ratio reaches. The ratio is compared as measured, never rounded first:
 * 4.499:1 is not AA.
 */
export function contrastLevel(ratio: number): ContrastLevel {
	return CONTRAST_LEVELS.find((level) => ratio >= CONTRAST_THRESHOLDS[level]) ?? "fail";
}

/**
 * A ratio for display, e.g. `"4.39"`. Cut to two decimals, not rounded, so a number
 * never reads as the threshold it is just below (4.496 shows as 4.49, and is not AA).
 */
export function formatRatio(ratio: number | null): string {
	if (ratio === null) return "n/a";
	// the epsilon keeps 4.5 from being cut to 4.49 by its binary representation
	return (Math.floor(ratio * 100 + 1e-9) / 100).toFixed(2);
}

/**
 * The pairs a schema is measured on, in {@link CONTRAST_GROUPS} order. The optional
 * keys follow the schema: no `surface-1` or `info` rows for a schema without them, and
 * a row for every intent it declares beyond the known six.
 */
export function contrastPairs(schema: TokenSchema): ContrastPair[] {
	const layers = LAYERS.filter((layer) => layer in schema.colors.role.paired);
	const intents = Object.keys(schema.colors.intent);
	const pair = (group: ContrastGroupId, text: string, on: string): ContrastPair => ({
		id: `${text}/${on}`,
		group,
		text,
		on,
	});
	return [
		...layers.map((layer) => pair("layer", `${layer}-foreground`, layer)),
		pair("layer", "foreground", "input"),
		...layers
			.filter((layer) => layer !== "muted")
			.map((layer) => pair("muted", "muted-foreground", layer)),
		...intents.map((intent) => pair("fill", `${intent}-foreground`, intent)),
		...intents.map((intent) =>
			pair("tint", `surface-${intent}-foreground`, `surface-${intent}`),
		),
		...intents.map((intent) =>
			pair("page", `surface-${intent}-foreground`, "background"),
		),
	];
}

/** Totals of a list of results; see {@link ContrastSummary}. */
export function summarizeContrast(results: readonly ContrastResult[]): ContrastSummary {
	const counts: Record<ContrastLevel, number> = {
		AAA: 0,
		AA: 0,
		"AA-large": 0,
		fail: 0,
	};
	let unmeasured = 0;
	let weakest: ContrastResult | null = null;
	for (const result of results) {
		if (result.ratio === null || result.level === null) {
			unmeasured++;
			continue;
		}
		counts[result.level]++;
		if (weakest === null || result.ratio < (weakest.ratio as number))
			weakest = result;
	}
	return {
		pairs: results.length,
		counts,
		unmeasured,
		level: unmeasured || !weakest ? null : weakest.level,
		weakest,
	};
}

/**
 * Measure one mode of a theme: every pair of {@link contrastPairs}, as painted.
 *
 * The colours are read from the generated tokens with every `color-mix()` evaluated,
 * so a derived token (`surface-{intent}-foreground`) is measured as the value a browser
 * computes. A translucent fill is blended over the page first, and translucent text
 * over its fill. A value that is not a literal colour (`var()` to a token the schema
 * does not declare, `currentColor`) gives a result with `ratio: null`, never a pass.
 *
 * @param schema - The mode's token schema
 * @param mode - Which mode it is; the derived tokens depend on it
 * @throws What `generateCssTokens` throws for a schema it rejects
 */
export function checkContrast(schema: TokenSchema, mode: "light" | "dark"): ModeContrast {
	const tokens = generateCssTokens(schema, "", { mode, fallback: "static" });
	const read = (token: string): Rgba | null => {
		const value = tokens[`color-${token}`];
		return value === undefined
			? null
			: evaluateColorExpression(value, (name) => tokens[name]);
	};
	// what a translucent fill shows through to; a translucent page has no known backdrop
	const page = read("background");
	const backdrop = page && page.a >= 1 ? page : null;

	const results = contrastPairs(schema).map((pair): ContrastResult => {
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
				onColor: null,
			};
		}
		const ratio = contrast(text, on);
		return {
			...pair,
			mode,
			ratio,
			level: contrastLevel(ratio),
			textColor: formatColor(text),
			onColor: formatColor(on),
		};
	});
	return { results, summary: summarizeContrast(results) };
}

/**
 * Measure a theme: `light`, `dark` when it has one, and the totals over both.
 *
 * @param theme - The theme to measure (the one actually painted: after a merge or a flip)
 * @throws What `generateCssTokens` throws for a schema it rejects
 */
export function checkThemeContrast(theme: ThemeSchema): ThemeContrast {
	const light = checkContrast(theme.light, "light");
	const dark = theme.dark ? checkContrast(theme.dark, "dark") : null;
	return {
		light,
		dark,
		summary: summarizeContrast([...light.results, ...(dark?.results ?? [])]),
	};
}
