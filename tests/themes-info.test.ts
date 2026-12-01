import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluateColorExpression, type Rgba, srgbToOklab } from "../src/color.ts";
import { bundledThemes } from "../src/themes/mod.ts";
import type { ThemeSchema, TokenSchema } from "../src/types.ts";

// Every bundled theme ships the optional `info` intent in both modes (convention 16).
// `info` is the quiet semantic intent: a near-grey blue. In a coloured theme it must
// still not read as one of the other three (ΔE_OK >= 0.10 from `success`, `warning` and
// `destructive`), nor as the theme's own grey (>= 0.05 from `muted.foreground`, the
// neutral a consumer draws a muted state in). Its `foreground` reaches 3:1 on it, the
// floor `destructive` holds in every coloured theme. The distance to the brand
// (`primary`, `accent`) is a preference and is not checked.
const themes = Object.entries(bundledThemes) as [string, ThemeSchema][];

/**
 * Themes that draw every semantic intent in one neutral on purpose; `info` follows and
 * is the entry `success` uses. An explicit list, so a new theme is never exempt by
 * accident.
 */
const MONOCHROME = ["gray", "mauve", "mist", "olive", "stone", "taupe"];

const SEMANTIC = ["success", "warning", "destructive"] as const;
const MIN_SEMANTIC_DISTANCE = 0.1;
const MIN_NEUTRAL_DISTANCE = 0.05;
const MIN_FOREGROUND_CONTRAST = 3;

/** Euclidean distance in OKLab, as `lintThemeSchema` measures fills. */
function deltaEOK(x: Rgba, y: Rgba): number {
	const [l1, a1, b1] = srgbToOklab(x.r, x.g, x.b);
	const [l2, a2, b2] = srgbToOklab(y.r, y.g, y.b);
	return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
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

/** What is wrong with a theme's `info`, each line naming the theme, the mode and the pair. */
function infoFindings(name: string, theme: ThemeSchema): string[] {
	const findings: string[] = [];
	for (const mode of ["light", "dark"] as const) {
		const schema = theme[mode];
		if (!schema) {
			findings.push(`${name} has no ${mode} mode`);
			continue;
		}
		const at = `${name} [${mode}]`;
		const intent = schema.colors.intent;
		const info = intent.info;
		if (!info) {
			findings.push(`${at} colors.intent.info is missing`);
			continue;
		}
		if (MONOCHROME.includes(name)) {
			if (JSON.stringify(info) !== JSON.stringify(intent.success)) {
				findings.push(`${at} info is not the entry success uses (monochrome)`);
			}
			continue;
		}
		const fill = evaluateColorExpression(info.DEFAULT);
		const foreground = evaluateColorExpression(info.foreground);
		if (!fill || !foreground) {
			findings.push(`${at} info cannot be measured (not a literal colour)`);
			continue;
		}
		for (const key of SEMANTIC) {
			const other = evaluateColorExpression(intent[key].DEFAULT);
			if (!other) {
				findings.push(`${at} ${key} cannot be measured (not a literal colour)`);
				continue;
			}
			const distance = deltaEOK(fill, other);
			if (distance < MIN_SEMANTIC_DISTANCE) {
				findings.push(
					`${at} info / ${key}: ΔE_OK ${distance.toFixed(3)} is under ` +
						`${MIN_SEMANTIC_DISTANCE} (${info.DEFAULT} / ${intent[key].DEFAULT})`,
				);
			}
		}
		const neutral = schema.colors.role.paired.muted.foreground;
		const grey = evaluateColorExpression(neutral);
		if (!grey) {
			findings.push(
				`${at} muted.foreground cannot be measured (not a literal colour)`,
			);
		} else if (deltaEOK(fill, grey) < MIN_NEUTRAL_DISTANCE) {
			findings.push(
				`${at} info / muted.foreground: ΔE_OK ${deltaEOK(fill, grey).toFixed(3)} is ` +
					`under ${MIN_NEUTRAL_DISTANCE} (${info.DEFAULT} / ${neutral})`,
			);
		}
		const ratio = contrast(fill, foreground);
		if (ratio < MIN_FOREGROUND_CONTRAST) {
			findings.push(
				`${at} info / info.foreground: ${ratio.toFixed(2)}:1 is under ` +
					`${MIN_FOREGROUND_CONTRAST}:1 (${info.foreground} on ${info.DEFAULT})`,
			);
		}
	}
	return findings;
}

test("bundled themes: every theme ships a distinct, legible `info` in both modes", () => {
	assert.ok(themes.length > 0, "no bundled themes were checked");
	const failures = themes.flatMap(([name, theme]) => infoFindings(name, theme));
	assert.ok(
		!failures.length,
		`${failures.length} finding(s) in bundled themes:\n  ${failures.join("\n  ")}`,
	);
});

// The exemption is for themes whose semantic intents already collapse by design. A name
// that is no longer a bundled theme, or a theme that has since gained colour, must not
// stay on the list.
test("bundled themes: the monochrome list names only themes that are monochrome", () => {
	const all: Record<string, ThemeSchema | undefined> = bundledThemes;
	for (const name of MONOCHROME) {
		const theme = all[name];
		if (!theme) assert.fail(`"${name}" is not a bundled theme`);
		for (const mode of ["light", "dark"] as const) {
			const schema: TokenSchema | undefined = theme[mode];
			if (!schema) assert.fail(`${name} has no ${mode} mode`);
			const { success, destructive } = schema.colors.intent;
			const a = evaluateColorExpression(success.DEFAULT);
			const b = evaluateColorExpression(destructive.DEFAULT);
			if (!a || !b) assert.fail(`${name} [${mode}] cannot be measured`);
			assert.ok(
				deltaEOK(a, b) < MIN_SEMANTIC_DISTANCE,
				`${name} [${mode}] draws success and destructive apart: it is not monochrome`,
			);
		}
	}
});

// The guard above is only worth something if it fires: break `info` in every coloured
// theme and mode, and the check must name exactly that theme, mode and pair.
test("bundled themes: a missing or colliding `info` is reported, naming theme, mode and pair", () => {
	for (const [name, theme] of themes) {
		if (MONOCHROME.includes(name)) continue;
		// already failing the first test, which names it; don't report it twice
		if (infoFindings(name, theme).length) continue;
		for (const mode of ["light", "dark"] as const) {
			const missing = structuredClone(theme);
			delete missing[mode]?.colors.intent.info;
			assert.deepEqual(infoFindings(name, missing), [
				`${name} [${mode}] colors.intent.info is missing`,
			]);

			const colliding = structuredClone(theme);
			const intent = colliding[mode]?.colors.intent;
			if (!intent?.info) assert.fail(`${name} [${mode}] has no info`);
			intent.info = { ...intent.info, DEFAULT: intent.warning.DEFAULT };
			const findings = infoFindings(name, colliding).filter((f) =>
				f.includes("ΔE_OK"),
			);
			assert.ok(
				findings.some((f) => f.startsWith(`${name} [${mode}] info / warning: `)),
				`${name} ${mode}: ${findings.join(" | ") || "nothing reported"}`,
			);
			assert.ok(
				findings.every((f) => f.startsWith(`${name} [${mode}] `)),
				`${name} ${mode}: reported outside the broken mode`,
			);

			// an `info` that is the theme's own grey is the other way to lose it
			const greyed = structuredClone(theme);
			const schema = greyed[mode];
			if (!schema?.colors.intent.info) assert.fail(`${name} [${mode}] has no info`);
			schema.colors.intent.info = {
				...schema.colors.intent.info,
				DEFAULT: schema.colors.role.paired.muted.foreground,
			};
			assert.ok(
				infoFindings(name, greyed).some((f) =>
					f.startsWith(`${name} [${mode}] info / muted.foreground: `),
				),
				`${name} ${mode}: info equal to muted.foreground was not reported`,
			);
		}
	}
});
