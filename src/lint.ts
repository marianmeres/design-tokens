/**
 * Design checks for a theme schema: problems that still generate a valid
 * stylesheet, but paint wrong.
 *
 * The generator's own errors are structural (it rejects a schema whose
 * stylesheet would be broken). What is checked here is a design question — two
 * fills of the same colour, a border that vanishes on a layer — so
 * {@link lintThemeSchema} reports and never throws, and the generator never
 * calls it. The consumer decides which findings matter.
 *
 * @module
 */

import { evaluateColorExpression, type Rgba, srgbToOklab } from "./color.ts";
import type { ThemeSchema } from "./types.ts";

/**
 * The rules {@link lintThemeSchema} applies:
 *
 * - `"fill-collapse"` — two fills (`background`, `muted`, `surface`, `surface-1`)
 *   are closer than `minFillDistance` (ΔE_OK) in one mode;
 * - `"border-invisible"` — `border`, composited over a fill, is below
 *   `minBorderContrast` (WCAG ratio) against that fill;
 * - `"unresolvable"` — a value the check reads cannot be measured (`var()`,
 *   `currentColor`, a missing value, a translucent `background`), so it is
 *   reported instead of being skipped silently.
 */
export type ThemeLintRule = "fill-collapse" | "border-invisible" | "unresolvable";

/** One problem reported by {@link lintThemeSchema}. */
export type ThemeLintFinding = {
	/** Which rule found it. */
	rule: ThemeLintRule;
	/** The mode the finding is in. */
	mode: "light" | "dark";
	/**
	 * Schema entry paths involved, e.g.
	 * `["colors.role.paired.muted", "colors.role.paired.surface-1"]`. Always the
	 * entry (`colors.role.single.border`), never its `.DEFAULT` leaf, so a
	 * consumer can filter every rule's findings with the same path.
	 */
	paths: string[];
	/** ΔE_OK for `fill-collapse`, the WCAG ratio for `border-invisible`; absent for `unresolvable`. */
	measured?: number;
	/** The limit `measured` fell below; absent for `unresolvable`. */
	threshold?: number;
	/** Human-readable description, prefixed with the mode (`[light] …`). */
	message: string;
};

/** Options accepted by {@link lintThemeSchema}. */
export type ThemeLintOptions = {
	/** Smallest ΔE_OK allowed between two fills. Default `0.01`. `0` turns the rule off. */
	minFillDistance?: number;
	/** Smallest WCAG ratio for `border` composited over each fill. Default `1.15`. `0` turns the rule off. */
	minBorderContrast?: number;
};

/** The fill ladder, in order. Extra `role.paired` keys are not compared: their purpose is unknown. */
const FILLS = ["background", "muted", "surface", "surface-1"] as const;
type Fill = (typeof FILLS)[number];

const DEFAULT_MIN_FILL_DISTANCE = 0.01;
const DEFAULT_MIN_BORDER_CONTRAST = 1.15;

const BORDER_PATH = "colors.role.single.border";
const fillPath = (fill: Fill): string => `colors.role.paired.${fill}`;

/** Euclidean distance in OKLab (how CSS Color 4 measures colour difference). */
function deltaEOK(x: Rgba, y: Rgba): number {
	const [l1, a1, b1] = srgbToOklab(x.r, x.g, x.b);
	const [l2, a2, b2] = srgbToOklab(y.r, y.g, y.b);
	return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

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

/** WCAG 2 contrast ratio. */
function contrast(x: Rgba, y: Rgba): number {
	const [hi, lo] = [luminance(x), luminance(y)].sort((p, q) => q - p);
	return (hi + 0.05) / (lo + 0.05);
}

/** `entry[key]` without trusting the schema's shape (the check never throws). */
function prop(entry: unknown, key: string): unknown {
	return entry !== null && typeof entry === "object"
		? (entry as Record<string, unknown>)[key]
		: undefined;
}

function assertThreshold(name: string, value: number): void {
	if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
		throw new TypeError(
			`lintThemeSchema: "${name}" must be a finite number >= 0 (got ${String(value)}).`,
		);
	}
}

/**
 * Check a theme for colour problems the generator cannot see, because the
 * stylesheet it would produce is valid: two fills painted the same colour, and
 * a `border` that disappears on one of the fills.
 *
 * Reports and never throws on the schema: two equal fills can be deliberate
 * (cards in the page's own colour), and code applying a brand at runtime must
 * not fail to paint because of a design finding. Filter the result by `rule`
 * and `paths` to keep what your UI depends on. Check the theme you actually
 * paint — after `mergeThemeSchema`, when you apply overrides.
 *
 * Rules, applied to `light` and (when present) `dark`:
 *
 * - `fill-collapse`: every pair of `background`, `muted`, `surface` and
 *   `surface-1` (when present) must be at least `minFillDistance` apart in
 *   OKLab (ΔE_OK). ΔE_OK rather than WCAG contrast, because contrast compares
 *   lightness only and scores two hues of the same lightness as equal. Extra
 *   `role.paired` keys are not compared.
 * - `border-invisible`: `border` composited over each fill must reach
 *   `minBorderContrast` (WCAG ratio) against that fill.
 * - `unresolvable`: a value these rules read that cannot be measured — `var()`,
 *   `currentColor`, an unsupported `color-mix()`, a missing value, or a
 *   translucent `background` (the colour under the page is unknown). Reported
 *   rather than skipped, so an empty result means the theme was checked.
 *
 * A translucent fill is blended over the mode's `background` before it is
 * measured, the way it paints. A `color-mix()` with literal operands is
 * evaluated, not reported.
 *
 * @param theme - The theme to check
 * @param options - Thresholds; see {@link ThemeLintOptions}
 * @returns Findings, light mode first; empty when the theme is clean
 * @throws TypeError if an option is not a finite number >= 0 (a programming
 * error, never a property of the schema)
 *
 * @example
 * ```ts
 * const findings = lintThemeSchema(mergeThemeSchema(base, brand));
 * // only the pair this UI paints next to each other
 * const relevant = findings.filter(
 * 	(f) =>
 * 		f.paths.includes("colors.role.paired.muted") &&
 * 		f.paths.includes("colors.role.paired.surface-1"),
 * );
 * ```
 */
export function lintThemeSchema(
	theme: ThemeSchema,
	options: ThemeLintOptions = {},
): ThemeLintFinding[] {
	const minFill = options.minFillDistance ?? DEFAULT_MIN_FILL_DISTANCE;
	const minBorder = options.minBorderContrast ?? DEFAULT_MIN_BORDER_CONTRAST;
	assertThreshold("minFillDistance", minFill);
	assertThreshold("minBorderContrast", minBorder);

	const findings: ThemeLintFinding[] = [];
	// `light` is required by the type; a missing one is checked anyway, so its
	// values come back as `unresolvable` instead of the mode passing silently.
	findings.push(...lintMode("light", prop(theme, "light"), minFill, minBorder));
	const dark = prop(theme, "dark");
	if (dark != null) findings.push(...lintMode("dark", dark, minFill, minBorder));
	return findings;
}

function lintMode(
	mode: "light" | "dark",
	schema: unknown,
	minFill: number,
	minBorder: number,
): ThemeLintFinding[] {
	const unresolvable: ThemeLintFinding[] = [];
	const report = (path: string, why: string): void => {
		unresolvable.push({
			rule: "unresolvable",
			mode,
			paths: [path],
			message: `[${mode}] "${path}" ${why}; it was not checked.`,
		});
	};

	const role = prop(prop(schema, "colors"), "role");
	const paired = prop(role, "paired");

	/** The DEFAULT value of a fill as painted, or null when it cannot be measured. */
	const read = (fill: Fill): Rgba | null | undefined => {
		const entry = prop(paired, fill);
		// surface-1 is optional: absent means "not part of this ladder"
		if (entry === undefined && fill === "surface-1") return undefined;
		return readColor(entry, fillPath(fill), report);
	};

	// Resolve every fill to the opaque colour it paints as.
	const painted = new Map<Fill, Rgba>();
	const background = read("background");
	if (background && background.a < 1) {
		report(
			fillPath("background"),
			`is translucent (alpha ${round(background.a)}), so the colour under the ` +
				`page decides how it paints, and that colour is unknown`,
		);
	} else if (background) {
		painted.set("background", background);
	}
	for (const fill of FILLS) {
		if (fill === "background") continue;
		const c = read(fill);
		if (!c) continue;
		if (c.a >= 1) {
			painted.set(fill, c);
			continue;
		}
		// a translucent fill paints over the page
		const page = painted.get("background");
		if (page) painted.set(fill, over(c, page));
		else {
			report(
				fillPath(fill),
				`is translucent and is blended over "${fillPath("background")}", ` +
					`which could not be measured`,
			);
		}
	}

	const collapses: ThemeLintFinding[] = [];
	const present = FILLS.filter((f) => painted.has(f));
	for (let i = 0; i < present.length; i++) {
		for (let j = i + 1; j < present.length; j++) {
			const [x, y] = [present[i], present[j]];
			const d = deltaEOK(painted.get(x) as Rgba, painted.get(y) as Rgba);
			if (d >= minFill) continue;
			collapses.push({
				rule: "fill-collapse",
				mode,
				paths: [fillPath(x), fillPath(y)],
				measured: d,
				threshold: minFill,
				message:
					`[${mode}] "${fillPath(x)}" and "${fillPath(y)}" ` +
					(d < 1e-9 ? "are the same colour" : "are almost the same colour") +
					` (ΔE_OK ${round(d)}, minimum ${minFill}).`,
			});
		}
	}

	const invisible: ThemeLintFinding[] = [];
	const borderEntry = prop(prop(role, "single"), "border");
	const border = readColor(borderEntry, BORDER_PATH, report);
	if (border) {
		for (const fill of present) {
			const under = painted.get(fill) as Rgba;
			const ratio = contrast(over(border, under), under);
			if (ratio >= minBorder) continue;
			invisible.push({
				rule: "border-invisible",
				mode,
				paths: [BORDER_PATH, fillPath(fill)],
				measured: ratio,
				threshold: minBorder,
				message:
					`[${mode}] "${BORDER_PATH}" is barely visible on "${fillPath(fill)}" ` +
					`(contrast ${round(ratio)}:1, minimum ${minBorder}:1).`,
			});
		}
	}

	return [...unresolvable, ...collapses, ...invisible];
}

/**
 * Parse a schema entry (a string, or an object with a `DEFAULT`) to a colour,
 * reporting why when it cannot be measured.
 */
function readColor(
	entry: unknown,
	path: string,
	report: (path: string, why: string) => void,
): Rgba | null {
	if (entry === undefined || entry === null) {
		report(path, "is missing");
		return null;
	}
	const value = typeof entry === "string" ? entry : prop(entry, "DEFAULT");
	if (typeof value !== "string") {
		report(path, "has no string DEFAULT");
		return null;
	}
	const c = evaluateColorExpression(value);
	if (!c) {
		report(
			path,
			`is "${value}", which is not a literal colour this check can read ` +
				`(var(), currentColor and color-mix() in other spaces are not resolved)`,
		);
	}
	return c;
}

const round = (n: number): string => String(Number(n.toFixed(4)));
