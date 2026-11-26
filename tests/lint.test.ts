import assert from "node:assert/strict";
import { test } from "node:test";
import { lintThemeSchema, type ThemeLintFinding } from "../src/lint.ts";
import type { ThemeSchema, TokenSchema } from "../src/types.ts";

const P = {
	background: "colors.role.paired.background",
	muted: "colors.role.paired.muted",
	surface: "colors.role.paired.surface",
	surface1: "colors.role.paired.surface-1",
	border: "colors.role.single.border",
} as const;

/** One mode with the given fills and border; intent colors are irrelevant here. */
const mode = (
	fills: { background: string; muted: string; surface: string; "surface-1"?: string },
	border: string,
): TokenSchema => {
	const pair = (DEFAULT: string) => ({ DEFAULT, foreground: "#000000" });
	const paired: TokenSchema["colors"]["role"]["paired"] = {
		background: pair(fills.background),
		muted: pair(fills.muted),
		surface: pair(fills.surface),
	};
	if (fills["surface-1"] !== undefined) paired["surface-1"] = pair(fills["surface-1"]);
	return {
		colors: {
			intent: {
				primary: pair("#2563eb"),
				accent: pair("#7c3aed"),
				destructive: pair("#dc2626"),
				warning: pair("#f59e0b"),
				success: pair("#059669"),
			},
			role: {
				paired,
				single: { foreground: "#000000", border, input: border, ring: "#2563eb" },
			},
		},
	};
};

/** A border that is visible on anything, so a test can look at one rule alone. */
const VISIBLE = "rgba(0, 0, 0, 0.5)";

const only = (findings: ThemeLintFinding[], rule: ThemeLintFinding["rule"]) =>
	findings.filter((f) => f.rule === rule);

const pairs = (findings: ThemeLintFinding[]) =>
	findings.map((f) => `${f.mode} ${f.paths.join(" | ")}`).sort();

// The real case behind the check: a hand-written slate brand that gave `surface-1` the
// colour of `muted`, so a `surface-1` band drawn over a `muted` sidebar disappeared.
const slateBrand: ThemeSchema = {
	light: mode(
		{
			background: "#ffffff",
			muted: "#f1f5f9",
			surface: "#ffffff",
			"surface-1": "#f1f5f9",
		},
		"#e2e8f0",
	),
	dark: mode(
		{
			background: "#0f172a",
			muted: "#1e293b",
			surface: "#1e293b",
			"surface-1": "#1e293b",
		},
		"#334155",
	),
};

test("slate brand: exactly the five collapsed fill pairs", () => {
	const findings = only(lintThemeSchema(slateBrand), "fill-collapse");
	assert.deepEqual(pairs(findings), [
		`dark ${P.muted} | ${P.surface}`,
		`dark ${P.muted} | ${P.surface1}`,
		`dark ${P.surface} | ${P.surface1}`,
		`light ${P.background} | ${P.surface}`,
		`light ${P.muted} | ${P.surface1}`,
	]);
	for (const f of findings) {
		assert.equal(f.measured, 0);
		assert.equal(f.threshold, 0.01);
		assert.match(f.message, /^\[(light|dark)\] ".+" and ".+" are the same colour/);
	}
});

test("slate brand: its solid light border vanishes on the light grey fills", () => {
	const findings = only(lintThemeSchema(slateBrand), "border-invisible");
	assert.deepEqual(pairs(findings), [
		`light ${P.border} | ${P.muted}`,
		`light ${P.border} | ${P.surface1}`,
	]);
	for (const f of findings) {
		assert.ok(f.measured !== undefined && f.measured < 1.15);
		assert.equal(f.threshold, 1.15);
	}
	assert.equal(only(lintThemeSchema(slateBrand), "unresolvable").length, 0);
});

test("findings are light mode first", () => {
	const modes = lintThemeSchema(slateBrand).map((f) => f.mode);
	const firstDark = modes.indexOf("dark");
	assert.ok(firstDark > 0);
	assert.ok(modes.slice(firstDark).every((m) => m === "dark"));
});

test("#fff, #ffffff and white are the same colour", () => {
	const theme = {
		light: mode({ background: "#fff", muted: "#ffffff", surface: "white" }, VISIBLE),
	};
	assert.deepEqual(pairs(lintThemeSchema(theme)), [
		`light ${P.background} | ${P.muted}`,
		`light ${P.background} | ${P.surface}`,
		`light ${P.muted} | ${P.surface}`,
	]);
});

test("default threshold: a pair just under 0.01 is reported, one just over is not", () => {
	// ΔE_OK(#808080, #7e7e7e) ≈ 0.0068; ΔE_OK(#808080, #7d7d7d) ≈ 0.0102
	const under = only(
		lintThemeSchema({
			light: mode(
				{ background: "#808080", muted: "#7e7e7e", surface: "#000000" },
				VISIBLE,
			),
		}),
		"fill-collapse",
	);
	assert.deepEqual(pairs(under), [`light ${P.background} | ${P.muted}`]);
	assert.ok(
		under[0].measured !== undefined && Math.abs(under[0].measured - 0.0068) < 1e-4,
	);
	assert.match(under[0].message, /are almost the same colour/);

	const over = only(
		lintThemeSchema({
			light: mode(
				{ background: "#808080", muted: "#7d7d7d", surface: "#000000" },
				VISIBLE,
			),
		}),
		"fill-collapse",
	);
	assert.deepEqual(over, []);
});

test("minFillDistance: the pair is reported below it, not at it", () => {
	const theme = {
		light: mode(
			{ background: "#808080", muted: "#7d7d7d", surface: "#000000" },
			VISIBLE,
		),
	};
	const [measured] = lintThemeSchema(theme, { minFillDistance: 1 })
		.filter((f) => f.paths.includes(P.muted) && f.paths.includes(P.background))
		.map((f) => f.measured as number);
	assert.equal(
		only(
			lintThemeSchema(theme, { minFillDistance: measured + 1e-9 }),
			"fill-collapse",
		).length,
		1,
	);
	assert.equal(
		only(lintThemeSchema(theme, { minFillDistance: measured }), "fill-collapse")
			.length,
		0,
	);
	assert.equal(
		only(lintThemeSchema(theme, { minFillDistance: 0 }), "fill-collapse").length,
		0,
	);
});

test("two hues of the same lightness are distinct fills (ΔE_OK, not WCAG contrast)", () => {
	// WCAG contrast 1.004 (it compares lightness only), yet ΔE_OK 0.32: clearly different
	const theme = {
		light: mode(
			{ background: "#ffffff", muted: "#e07070", surface: "#00aa00" },
			VISIBLE,
		),
	};
	assert.deepEqual(only(lintThemeSchema(theme), "fill-collapse"), []);
});

test("a translucent fill is blended over background before it is compared", () => {
	// 50% white over black paints as #808080, which is exactly `surface`
	const theme = {
		light: mode(
			{
				background: "#000000",
				muted: "rgba(255, 255, 255, 0.5)",
				surface: "#808080",
			},
			VISIBLE,
		),
	};
	const findings = only(lintThemeSchema(theme), "fill-collapse");
	assert.deepEqual(pairs(findings), [`light ${P.muted} | ${P.surface}`]);
	assert.ok((findings[0].measured as number) < 0.002);
});

test("a translucent background cannot be measured, nor fills blended over it", () => {
	const theme = {
		light: mode(
			{
				background: "rgba(255, 255, 255, 0.5)",
				muted: "rgba(0, 0, 0, 0.1)",
				surface: "#eeeeee",
			},
			VISIBLE,
		),
	};
	const findings = lintThemeSchema(theme);
	assert.deepEqual(
		only(findings, "unresolvable").map((f) => f.paths[0]),
		[P.background, P.muted],
	);
	assert.match(findings[0].message, /translucent/);
	assert.equal(only(findings, "fill-collapse").length, 0);
});

test("a var() value is reported as unresolvable, naming its path", () => {
	const theme = {
		light: mode(
			{ background: "#ffffff", muted: "var(--brand-muted)", surface: "#eeeeee" },
			"var(--brand-border)",
		),
	};
	const findings = lintThemeSchema(theme);
	assert.deepEqual(
		findings.map((f) => [f.rule, f.paths]),
		[
			["unresolvable", [P.muted]],
			["unresolvable", [P.border]],
		],
	);
	for (const f of findings) {
		assert.equal(f.measured, undefined);
		assert.equal(f.threshold, undefined);
		assert.match(f.message, /var\(--brand-/);
	}
});

test("a color-mix() of literals is measured, not reported", () => {
	const theme = {
		light: mode(
			{
				background: "#000000",
				muted: "color-mix(in srgb, #ffffff 50%, #000000)",
				surface: "#808080",
			},
			VISIBLE,
		),
	};
	assert.deepEqual(only(lintThemeSchema(theme), "unresolvable"), []);
	assert.deepEqual(pairs(only(lintThemeSchema(theme), "fill-collapse")), [
		`light ${P.muted} | ${P.surface}`,
	]);
});

test("a schema without surface-1 is compared on three fills", () => {
	const theme = {
		light: mode(
			{ background: "#eeeeee", muted: "#eeeeee", surface: "#eeeeee" },
			VISIBLE,
		),
	};
	const findings = lintThemeSchema(theme);
	assert.equal(findings.length, 3);
	assert.ok(findings.every((f) => f.rule === "fill-collapse"));
	assert.ok(findings.every((f) => !f.paths.includes(P.surface1)));
});

test("a theme without dark is checked in light mode only", () => {
	const findings = lintThemeSchema({ light: slateBrand.light });
	assert.ok(findings.length > 0);
	assert.ok(findings.every((f) => f.mode === "light"));
});

test("extra role.paired keys are not compared", () => {
	const light = mode(
		{ background: "#ffffff", muted: "#f4f4f5", surface: "#e4e4e7" },
		VISIBLE,
	);
	light.colors.role.paired["surface-2"] = { DEFAULT: "#ffffff", foreground: "#000000" };
	assert.deepEqual(lintThemeSchema({ light }), []);
});

test("border-invisible: a solid border equal to a fill is reported on that fill", () => {
	const theme = {
		dark: mode(
			{ background: "#18181b", muted: "#27272a", surface: "#3f3f46" },
			"#3f3f46",
		),
		light: mode(
			{ background: "#ffffff", muted: "#f4f4f5", surface: "#e4e4e7" },
			VISIBLE,
		),
	};
	const findings = lintThemeSchema(theme);
	assert.deepEqual(pairs(findings), [`dark ${P.border} | ${P.surface}`]);
	assert.equal(findings[0].measured, 1);
	assert.match(findings[0].message, /^\[dark\] .*contrast 1:1, minimum 1\.15:1/);
});

test("border may be a ColorValue object", () => {
	const light = mode(
		{ background: "#ffffff", muted: "#f4f4f5", surface: "#e4e4e7" },
		VISIBLE,
	);
	light.colors.role.single.border = { DEFAULT: "#e4e4e7", hover: "#d4d4d8" };
	// equal to `surface` (1:1); on `muted` it measures 1.156, just above the floor
	assert.deepEqual(pairs(lintThemeSchema({ light })), [
		`light ${P.border} | ${P.surface}`,
	]);
});

test("never throws on a malformed schema: missing values are unresolvable", () => {
	const broken = {
		light: { colors: { role: { paired: { background: { DEFAULT: "#fff" } } } } },
	};
	const findings = lintThemeSchema(broken as unknown as ThemeSchema);
	assert.deepEqual(
		findings.map((f) => [f.rule, f.paths[0]]),
		[
			["unresolvable", P.muted],
			["unresolvable", P.surface],
			["unresolvable", P.border],
		],
	);
	assert.match(findings[0].message, /is missing/);

	const noDefault = mode(
		{ background: "#ffffff", muted: "#f4f4f5", surface: "#e4e4e7" },
		VISIBLE,
	);
	(noDefault.colors.role.paired.muted as unknown as Record<string, unknown>).DEFAULT =
		5;
	assert.match(
		lintThemeSchema({ light: noDefault })[0].message,
		/has no string DEFAULT/,
	);

	assert.doesNotThrow(() => lintThemeSchema({} as unknown as ThemeSchema));
	assert.doesNotThrow(() => lintThemeSchema(null as unknown as ThemeSchema));
});

test("an invalid option throws: it is a programming error, not a schema finding", () => {
	for (const bad of [Number.NaN, -1, Number.POSITIVE_INFINITY]) {
		assert.throws(
			() => lintThemeSchema(slateBrand, { minFillDistance: bad }),
			TypeError,
		);
		assert.throws(
			() => lintThemeSchema(slateBrand, { minBorderContrast: bad }),
			TypeError,
		);
	}
});
