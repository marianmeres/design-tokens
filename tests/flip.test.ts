import assert from "node:assert/strict";
import { test } from "node:test";
import { parseColor } from "../src/color.ts";
import { flipThemeSchema } from "../src/flip.ts";
import { generateCssTokens } from "../src/generate.ts";
import { lintThemeSchema } from "../src/lint.ts";
import { mergeThemeSchema } from "../src/merge.ts";
import { bundledThemes } from "../src/themes/mod.ts";
import type { SingleColor, ThemeSchema } from "../src/types.ts";

/**
 * A base whose primary carries explicit states (so a test can see them move with the
 * entry) and whose ring is the primary at an alpha (so a double flip is the identity).
 */
const base: ThemeSchema = {
	light: {
		colors: {
			intent: {
				primary: {
					DEFAULT: "#27272a",
					foreground: "#ffffff",
					hover: "#3f3f46",
					active: "#52525b",
					foregroundHover: "#fafafa",
				},
				accent: { DEFAULT: "#71717a", foreground: "#000000" },
				destructive: { DEFAULT: "#e11d48", foreground: "#ffffff" },
				warning: { DEFAULT: "#f59e0b", foreground: "#000000" },
				success: { DEFAULT: "#059669", foreground: "#ffffff" },
			},
			role: {
				paired: {
					background: { DEFAULT: "#fafafa", foreground: "#18181b" },
					muted: { DEFAULT: "#f4f4f5", foreground: "#71717a" },
					surface: { DEFAULT: "#e4e4e7", foreground: "#18181b" },
				},
				single: {
					foreground: "#18181b",
					border: { DEFAULT: "#d4d4d8", hover: "#a1a1aa" },
					input: { DEFAULT: "#fafafa" },
					ring: "rgba(39, 39, 42, 0.2)",
				},
			},
		},
	},
	dark: {
		colors: {
			intent: {
				primary: { DEFAULT: "#fafafa", foreground: "#18181b" },
				accent: { DEFAULT: "#a1a1aa", foreground: "#09090b" },
				destructive: { DEFAULT: "#fb7185", foreground: "#18181b" },
				warning: { DEFAULT: "#fbbf24", foreground: "#18181b" },
				success: { DEFAULT: "#34d399", foreground: "#18181b" },
			},
			role: {
				paired: {
					background: { DEFAULT: "#18181b", foreground: "#fafafa" },
					muted: { DEFAULT: "#27272a", foreground: "#a1a1aa" },
					surface: { DEFAULT: "#3f3f46", foreground: "#fafafa" },
				},
				single: {
					foreground: "#fafafa",
					border: { DEFAULT: "#3f3f46" },
					input: { DEFAULT: "#18181b" },
					ring: "rgba(250, 250, 250, 0.25)",
				},
			},
		},
	},
};

/** `base` with another light `ring`, to exercise the ring rule on its own. */
function withLightRing(ring: SingleColor): ThemeSchema {
	return mergeThemeSchema(base, { light: { colors: { role: { single: { ring } } } } });
}

// --- the swap ---

test("flipThemeSchema - primary and accent exchange whole entries, in every mode", () => {
	const flipped = flipThemeSchema(base);
	// Explicit states travel with their colour instead of staying behind on the role.
	assert.deepStrictEqual(
		flipped.light.colors.intent.accent,
		base.light.colors.intent.primary,
	);
	assert.deepStrictEqual(
		flipped.light.colors.intent.primary,
		base.light.colors.intent.accent,
	);
	assert.deepStrictEqual(
		flipped.dark?.colors.intent.primary,
		base.dark?.colors.intent.accent,
	);
	assert.deepStrictEqual(
		flipped.dark?.colors.intent.accent,
		base.dark?.colors.intent.primary,
	);
});

test("flipThemeSchema - everything but primary, accent and ring is left as it was", () => {
	const flipped = flipThemeSchema(base);
	for (const mode of ["light", "dark"] as const) {
		const before = structuredClone(base[mode]);
		const after = structuredClone(flipped[mode]);
		assert.ok(before && after);
		for (const schema of [before, after]) {
			const { intent, role } = schema.colors as unknown as {
				intent: Record<string, unknown>;
				role: { single: Record<string, unknown> };
			};
			delete intent.primary;
			delete intent.accent;
			delete role.single.ring;
		}
		assert.deepStrictEqual(after, before, mode);
	}
});

test("flipThemeSchema - keeps the key order, so generated tokens keep theirs", () => {
	const flipped = flipThemeSchema(base);
	assert.deepStrictEqual(
		Object.keys(flipped.light.colors.intent),
		Object.keys(base.light.colors.intent),
	);
});

test("flipThemeSchema - never mutates the theme, and shares nothing with it", () => {
	const snapshot = JSON.stringify(base);
	const flipped = flipThemeSchema(base);
	flipped.light.colors.intent.primary.DEFAULT = "#000000";
	flipped.light.colors.intent.accent.DEFAULT = "#000000";
	flipped.light.colors.role.paired.muted.DEFAULT = "#000000";
	assert.deepStrictEqual(JSON.stringify(base), snapshot);
});

test("flipThemeSchema - a theme without a dark mode comes back without one", () => {
	const flipped = flipThemeSchema({ light: base.light });
	assert.deepStrictEqual(Object.keys(flipped), ["light"]);
	assert.deepStrictEqual(
		flipped.light.colors.intent.primary,
		base.light.colors.intent.accent,
	);
});

// --- the ring ---

test("flipThemeSchema - ring becomes the new primary at the alpha the ring had", () => {
	const flipped = flipThemeSchema(base);
	// light: accent #71717a is the new primary, the ring was at 0.2
	assert.deepStrictEqual(
		flipped.light.colors.role.single.ring,
		"rgba(113, 113, 122, 0.2)",
	);
	// dark: accent #a1a1aa, the ring was at 0.25
	assert.deepStrictEqual(
		flipped.dark?.colors.role.single.ring,
		"rgba(161, 161, 170, 0.25)",
	);
});

test("flipThemeSchema - the ring's own colour does not matter, only its alpha", () => {
	// A ring in another shade of the old primary's family, as most dark modes have it.
	const flipped = flipThemeSchema(withLightRing("rgba(8, 145, 178, 0.4)"));
	assert.deepStrictEqual(
		flipped.light.colors.role.single.ring,
		"rgba(113, 113, 122, 0.4)",
	);
});

test("flipThemeSchema - an opaque ring becomes the opaque new primary", () => {
	const flipped = flipThemeSchema(withLightRing("#27272a"));
	assert.deepStrictEqual(flipped.light.colors.role.single.ring, "#71717a");
});

test("flipThemeSchema - an object ring stays an object; its explicit states are dropped", () => {
	const flipped = flipThemeSchema(
		withLightRing({
			DEFAULT: "rgba(39, 39, 42, 0.2)",
			hover: "rgba(39, 39, 42, 0.3)",
			active: "rgba(39, 39, 42, 0.4)",
		}),
	);
	assert.deepStrictEqual(flipped.light.colors.role.single.ring, {
		DEFAULT: "rgba(113, 113, 122, 0.2)",
	});
});

test("flipThemeSchema - a ring that is not a literal colour is left as it was", () => {
	for (const ring of ["var(--brand-ring)", "currentColor"]) {
		const flipped = flipThemeSchema(withLightRing(ring));
		assert.deepStrictEqual(flipped.light.colors.role.single.ring, ring);
	}
	const object = { DEFAULT: "var(--brand-ring)", hover: "var(--brand-ring-hover)" };
	assert.deepStrictEqual(
		flipThemeSchema(withLightRing(object)).light.colors.role.single.ring,
		object,
	);
});

test("flipThemeSchema - a new primary that is not a literal colour leaves the ring alone", () => {
	const theme = mergeThemeSchema(base, {
		light: {
			colors: {
				intent: { accent: { DEFAULT: "var(--brand)", foreground: "#ffffff" } },
			},
		},
	});
	const flipped = flipThemeSchema(theme);
	assert.deepStrictEqual(flipped.light.colors.intent.primary.DEFAULT, "var(--brand)");
	assert.deepStrictEqual(
		flipped.light.colors.role.single.ring,
		base.light.colors.role.single.ring,
	);
});

test("flipThemeSchema - flipping twice restores a theme whose ring is its primary", () => {
	assert.deepStrictEqual(flipThemeSchema(flipThemeSchema(base)), base);
});

// --- invalid input ---

test("flipThemeSchema - a theme without a light mode throws", () => {
	for (const bad of [null, undefined, "zinc", {}, { dark: base.dark }]) {
		assert.throws(
			() => flipThemeSchema(bad as unknown as ThemeSchema),
			(e: unknown) =>
				e instanceof Error &&
				e.message.includes(`must be a complete ThemeSchema`),
		);
	}
});

test("flipThemeSchema - a mode without primary or accent throws, naming the path", () => {
	const noAccent = structuredClone(base) as unknown as {
		dark: { colors: { intent: Record<string, unknown> } };
	};
	delete noAccent.dark.colors.intent.accent;
	assert.throws(
		() => flipThemeSchema(noAccent as unknown as ThemeSchema),
		(e: unknown) =>
			e instanceof Error &&
			e.message.includes(`"dark.colors.intent.accent" is missing`),
	);
	assert.throws(
		() => flipThemeSchema({ light: {} } as unknown as ThemeSchema),
		(e: unknown) =>
			e instanceof Error &&
			e.message.includes(`"light.colors.intent.primary" is missing`),
	);
});

// --- what a flip does to the stylesheet, over every bundled theme ---

const themes = Object.entries(bundledThemes) as [string, ThemeSchema][];
const swapNames = (key: string): string =>
	key.replace(/primary|accent/g, (name) => (name === "primary" ? "accent" : "primary"));
const isRingToken = (key: string): boolean => /^color-ring(-|$)/.test(key);

test("bundled themes: a flip yields the same token values under exchanged names; only ring changes", () => {
	assert.ok(themes.length > 0, "no bundled themes were checked");
	for (const [name, theme] of themes) {
		const flipped = flipThemeSchema(theme);
		for (const mode of ["light", "dark"] as const) {
			const source = theme[mode];
			const target = flipped[mode];
			if (!source || !target) continue;
			// literal values, so that a derived token cannot hide behind a var() name
			const before = generateCssTokens(source, "", { mode, fallback: "static" });
			const after = generateCssTokens(target, "", { mode, fallback: "static" });
			assert.deepStrictEqual(
				Object.keys(after).sort(),
				Object.keys(before).map(swapNames).sort(),
				`${name} ${mode}: token names`,
			);
			for (const [key, value] of Object.entries(before)) {
				if (isRingToken(key)) continue;
				assert.deepStrictEqual(
					after[swapNames(key)],
					value,
					`${name} ${mode}: ${swapNames(key)}`,
				);
			}
		}
	}
});

test("bundled themes: the flipped ring is the new primary's colour at the ring's alpha", () => {
	for (const [name, theme] of themes) {
		const flipped = flipThemeSchema(theme);
		for (const mode of ["light", "dark"] as const) {
			const source = theme[mode];
			const target = flipped[mode];
			if (!source || !target) continue;
			const was = parseColor(source.colors.role.single.ring as string);
			const now = parseColor(target.colors.role.single.ring as string);
			const primary = parseColor(target.colors.intent.primary.DEFAULT);
			assert.ok(was && now && primary, `${name} ${mode}: unparseable`);
			assert.deepStrictEqual(now, { ...primary, a: was.a }, `${name} ${mode}`);
		}
	}
});

// `info` is not a brand role: a flip leaves the entry where it is, so a derived flip
// (violet-cyan) carries its source's `info` without declaring one.
test("bundled themes: a flip leaves the optional info intent alone, in place", () => {
	for (const [name, theme] of themes) {
		const flipped = flipThemeSchema(theme);
		for (const mode of ["light", "dark"] as const) {
			const source = theme[mode];
			const target = flipped[mode];
			if (!source || !target) continue;
			assert.ok(source.colors.intent.info, `${name} ${mode}: no info`);
			assert.deepStrictEqual(
				target.colors.intent.info,
				source.colors.intent.info,
				`${name} ${mode}`,
			);
			assert.deepStrictEqual(
				Object.keys(target.colors.intent),
				Object.keys(source.colors.intent),
				`${name} ${mode}: key order`,
			);
		}
	}
	assert.deepStrictEqual(
		bundledThemes.violetCyan.light.colors.intent.info,
		bundledThemes.cyanViolet.light.colors.intent.info,
	);
	assert.deepStrictEqual(
		bundledThemes.violetCyan.dark?.colors.intent.info,
		bundledThemes.cyanViolet.dark?.colors.intent.info,
	);
});

test("bundled themes: a flip introduces no lint finding", () => {
	for (const [name, theme] of themes) {
		assert.deepStrictEqual(lintThemeSchema(flipThemeSchema(theme)), [], name);
	}
});
