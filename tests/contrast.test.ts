import assert from "node:assert/strict";
import { test } from "node:test";
import { bundledThemes } from "../src/themes/mod.ts";
import type { ThemeSchema, TokenSchema } from "../src/types.ts";
import {
	CONTRAST_GROUPS,
	type ContrastResult,
	checkContrast,
	checkThemeContrast,
	contrastLevel,
	contrastPairs,
	formatRatio,
	summarizeContrast,
} from "../theme-preview-builder/src/contrast.ts";

// The contrast check behind the preview builder's Contrast view and
// `pnpm run contrast:report`: authoring-time tooling, not package API. What is held
// here is the measuring (the WCAG ratio, compositing, the grades and their boundaries)
// and that every bundled theme can be measured in full. Which grade a bundled theme
// gets is reported, not asserted: most have pairs below AA today.

/**
 * A complete schema in black on white (`dark`: white on black, the way a dark mode is
 * drawn); `over` replaces entries by key.
 */
function schema(
	over: {
		intent?: Record<string, { DEFAULT: string; foreground: string }>;
		paired?: Record<string, { DEFAULT: string; foreground: string }>;
		single?: Record<string, string>;
	},
	dark = false,
): TokenSchema {
	const [ink, paper] = dark ? ["#ffffff", "#000000"] : ["#000000", "#ffffff"];
	const fill = { DEFAULT: ink, foreground: paper };
	const layer = { DEFAULT: paper, foreground: ink };
	return {
		colors: {
			intent: {
				primary: fill,
				accent: fill,
				destructive: fill,
				warning: fill,
				success: fill,
				...over.intent,
			},
			role: {
				paired: {
					background: layer,
					muted: layer,
					surface: layer,
					...over.paired,
				},
				single: {
					foreground: ink,
					border: ink,
					input: paper,
					ring: ink,
					...over.single,
				},
			},
		},
	};
}

const pairOf = (results: ContrastResult[], id: string): ContrastResult => {
	const found = results.find((r) => r.id === id);
	assert.ok(found, `no pair "${id}" in ${results.map((r) => r.id).join(", ")}`);
	return found;
};

const near = (actual: number | null, expected: number, message: string): void => {
	assert.ok(
		actual !== null && Math.abs(actual - expected) < 0.005,
		`${message}: ${actual} is not ${expected}`,
	);
};

test("contrastLevel: the boundaries are 3, 4.5 and 7, inclusive and unrounded", () => {
	assert.equal(contrastLevel(1), "fail");
	assert.equal(contrastLevel(2.999), "fail");
	assert.equal(contrastLevel(3), "AA-large");
	assert.equal(contrastLevel(4.499), "AA-large");
	assert.equal(contrastLevel(4.5), "AA");
	assert.equal(contrastLevel(6.999), "AA");
	assert.equal(contrastLevel(7), "AAA");
	assert.equal(contrastLevel(21), "AAA");
});

test("formatRatio: cut to two decimals, so a ratio never shows as the level it misses", () => {
	assert.equal(formatRatio(4.496), "4.49");
	assert.equal(formatRatio(2.9999), "2.99");
	assert.equal(formatRatio(4.5), "4.50");
	assert.equal(formatRatio(7), "7.00");
	assert.equal(formatRatio(21), "21.00");
	assert.equal(formatRatio(null), "n/a");
});

test("checkContrast: the WCAG ratio of known pairs", () => {
	const { results } = checkContrast(
		schema({
			paired: {
				// the classic: #767676 is the lightest grey that is AA on white
				muted: { DEFAULT: "#ffffff", foreground: "#767676" },
				surface: { DEFAULT: "#ffffff", foreground: "#777777" },
			},
			intent: { primary: { DEFAULT: "#808080", foreground: "#808080" } },
		}),
		"light",
	);
	const page = pairOf(results, "background-foreground/background");
	near(page.ratio, 21, "black on white");
	assert.equal(page.level, "AAA");

	const grey = pairOf(results, "muted-foreground/muted");
	near(grey.ratio, 4.54, "#767676 on white");
	assert.equal(grey.level, "AA");

	const lighter = pairOf(results, "surface-foreground/surface");
	near(lighter.ratio, 4.48, "#777777 on white");
	assert.equal(lighter.level, "AA-large");

	const same = pairOf(results, "primary-foreground/primary");
	near(same.ratio, 1, "a colour on itself");
	assert.equal(same.level, "fail");
});

test("checkContrast: the pairs, grouped in order, follow the schema's optional keys", () => {
	const bare = contrastPairs(schema({}));
	assert.deepEqual(
		bare.map((p) => p.id),
		[
			"background-foreground/background",
			"muted-foreground/muted",
			"surface-foreground/surface",
			"foreground/input",
			"muted-foreground/background",
			"muted-foreground/surface",
			"primary-foreground/primary",
			"accent-foreground/accent",
			"destructive-foreground/destructive",
			"warning-foreground/warning",
			"success-foreground/success",
			"surface-primary-foreground/surface-primary",
			"surface-accent-foreground/surface-accent",
			"surface-destructive-foreground/surface-destructive",
			"surface-warning-foreground/surface-warning",
			"surface-success-foreground/surface-success",
			"surface-primary-foreground/background",
			"surface-accent-foreground/background",
			"surface-destructive-foreground/background",
			"surface-warning-foreground/background",
			"surface-success-foreground/background",
		],
	);
	// groups come in CONTRAST_GROUPS order, each in one run
	const order = CONTRAST_GROUPS.map((g) => g.id);
	const seen = bare.map((p) => p.group).filter((g, i, all) => g !== all[i - 1]);
	assert.deepEqual(seen, order);

	// `surface-1` and `info` add their rows; so does an intent beyond the known ones
	const full = contrastPairs(
		schema({
			paired: { "surface-1": { DEFAULT: "#eeeeee", foreground: "#000000" } },
			intent: {
				info: { DEFAULT: "#000000", foreground: "#ffffff" },
				brand: { DEFAULT: "#000000", foreground: "#ffffff" },
			},
		}),
	).map((p) => p.id);
	for (const id of [
		"surface-1-foreground/surface-1",
		"muted-foreground/surface-1",
		"info-foreground/info",
		"surface-info-foreground/surface-info",
		"surface-info-foreground/background",
		"brand-foreground/brand",
		"surface-brand-foreground/surface-brand",
		"surface-brand-foreground/background",
	]) {
		assert.ok(full.includes(id), `missing "${id}"`);
	}
	assert.equal(full.length, bare.length + 8);
	assert.equal(new Set(full).size, full.length, "pair ids are unique");
});

test("checkContrast: derived tint tokens are measured as the browser computes them", () => {
	const { results } = checkContrast(
		schema({ intent: { primary: { DEFAULT: "#0000ff", foreground: "#ffffff" } } }),
		"light",
	);
	// surface-primary = blue 15% over white; its foreground = blue mixed 50% to black
	const tint = pairOf(results, "surface-primary-foreground/surface-primary");
	assert.equal(tint.onColor, "#d9d9ff");
	assert.equal(tint.textColor, "#000080");
	near(tint.ratio, 11.68, "navy on the blue tint");
	// the same text colour on the page
	const onPage = pairOf(results, "surface-primary-foreground/background");
	assert.equal(onPage.textColor, "#000080");
	assert.equal(onPage.onColor, "#ffffff");
});

test("checkContrast: a translucent colour is blended the way it paints", () => {
	const { results } = checkContrast(
		schema({
			paired: {
				// 50% black text on white paints #808080
				muted: { DEFAULT: "#ffffff", foreground: "rgba(0, 0, 0, 0.5)" },
				// a 50% black fill over the white page paints #808080
				surface: { DEFAULT: "rgba(0, 0, 0, 0.5)", foreground: "#000000" },
			},
		}),
		"light",
	);
	// the ratio is that of the blend itself (half grey, 127.5 of 255), which the hex rounds
	const text = pairOf(results, "muted-foreground/muted");
	assert.equal(text.textColor, "#808080");
	near(text.ratio, 3.98, "half grey on white");

	const fill = pairOf(results, "surface-foreground/surface");
	assert.equal(fill.onColor, "#808080");
	near(fill.ratio, 5.28, "black on half grey");

	// translucent text on a translucent fill: the fill first, then the text over it
	const both = pairOf(results, "muted-foreground/surface");
	assert.equal(both.onColor, "#808080");
	assert.equal(both.textColor, "#404040");
});

test("checkContrast: a colour that cannot be read is unmeasured, never a pass", () => {
	const { results, summary } = checkContrast(
		schema({
			paired: { muted: { DEFAULT: "#ffffff", foreground: "currentColor" } },
			single: { input: "var(--not-declared)" },
		}),
		"light",
	);
	for (const id of [
		"muted-foreground/muted",
		"muted-foreground/background",
		"muted-foreground/surface",
		"foreground/input",
	]) {
		const r = pairOf(results, id);
		assert.deepEqual(
			[r.ratio, r.level, r.textColor, r.onColor],
			[null, null, null, null],
			id,
		);
	}
	assert.equal(summary.unmeasured, 4);
	assert.equal(summary.level, null, "no verdict while a pair is unmeasured");
	assert.equal(summary.pairs, results.length);
	// the rest is still measured
	assert.equal(pairOf(results, "background-foreground/background").level, "AAA");
});

test("checkContrast: a translucent fill over a translucent page is unmeasured", () => {
	const { results } = checkContrast(
		schema({
			paired: {
				background: {
					DEFAULT: "rgba(255, 255, 255, 0.5)",
					foreground: "#000000",
				},
				surface: { DEFAULT: "rgba(0, 0, 0, 0.5)", foreground: "#000000" },
			},
		}),
		"light",
	);
	assert.equal(pairOf(results, "surface-foreground/surface").ratio, null);
	assert.equal(pairOf(results, "background-foreground/background").ratio, null);
});

test("summarizeContrast: counts per level, the weakest pair, and its level as the verdict", () => {
	const { results, summary } = checkContrast(
		schema({
			paired: { muted: { DEFAULT: "#ffffff", foreground: "#777777" } },
			intent: { warning: { DEFAULT: "#767676", foreground: "#808080" } },
		}),
		"light",
	);
	assert.equal(summary.pairs, results.length);
	assert.equal(
		summary.counts.AAA +
			summary.counts.AA +
			summary.counts["AA-large"] +
			summary.counts.fail,
		results.length,
	);
	// the grey warning label is the one pair below 3:1; #777777 is large-only on the
	// three layers muted text is measured on
	assert.equal(summary.counts.fail, 1);
	assert.equal(summary.counts["AA-large"], 3);
	assert.equal(summary.weakest?.id, "warning-foreground/warning");
	assert.equal(summary.level, "fail");

	assert.deepEqual(summarizeContrast([]), {
		pairs: 0,
		counts: { AAA: 0, AA: 0, "AA-large": 0, fail: 0 },
		unmeasured: 0,
		level: null,
		weakest: null,
	});
});

test("checkThemeContrast: both modes, and totals over both; no dark mode is null", () => {
	const light = schema({});
	// #888888 on black is 5.9:1
	const dark = schema(
		{ paired: { muted: { DEFAULT: "#000000", foreground: "#888888" } } },
		true,
	);
	const both = checkThemeContrast({ light, dark });
	assert.equal(both.light.summary.level, "AAA");
	assert.equal(both.dark?.summary.level, "AA");
	assert.equal(both.summary.pairs, both.light.results.length * 2);
	assert.equal(both.summary.level, "AA", "the weaker mode decides");
	assert.equal(both.summary.weakest?.text, "muted-foreground");

	const single = checkThemeContrast({ light });
	assert.equal(single.dark, null);
	assert.equal(single.summary.pairs, single.light.results.length);
});

test("bundled themes: every pair of every theme can be measured, in both modes", () => {
	const themes = Object.entries(bundledThemes) as [string, ThemeSchema][];
	assert.ok(themes.length > 0, "no bundled themes were checked");
	const problems: string[] = [];
	for (const [name, theme] of themes) {
		const report = checkThemeContrast(theme);
		for (const mode of ["light", "dark"] as const) {
			const checked = report[mode];
			if (!checked) {
				problems.push(`${name} has no ${mode} mode`);
				continue;
			}
			// 5 layer rows, 3 muted, and 3 rows for each of the 6 intents
			if (checked.results.length !== 26) {
				problems.push(`${name} [${mode}] has ${checked.results.length} pairs`);
			}
			for (const r of checked.results) {
				if (r.ratio === null)
					problems.push(`${name} [${mode}] ${r.id} unmeasured`);
			}
		}
		if (report.summary.level === null) problems.push(`${name} has no verdict`);
	}
	assert.ok(
		!problems.length,
		`${problems.length} problem(s):\n  ${problems.join("\n  ")}`,
	);
});
