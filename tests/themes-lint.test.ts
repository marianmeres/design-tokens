import assert from "node:assert/strict";
import { test } from "node:test";
import { lintThemeSchema } from "../src/lint.ts";
import { bundledThemes } from "../src/themes/mod.ts";
import type { ThemeSchema } from "../src/types.ts";

// Every bundled theme passes `lintThemeSchema` at its defaults, in every mode: the four
// fills are pairwise distinct (ΔE_OK >= 0.01, convention 14) and `border` is visible on
// each of them (>= 1.15:1, convention 12), with every value resolvable. The rules live in
// the library, so a brand schema written outside this repo gets the same check.
const themes = Object.entries(bundledThemes) as [string, ThemeSchema][];

test("bundled themes: lintThemeSchema reports nothing, in either mode", () => {
	assert.ok(themes.length > 0, "no bundled themes were checked");
	const failures = themes.flatMap(([name, theme]) =>
		lintThemeSchema(theme).map((f) => `${name} ${f.message}`),
	);
	assert.ok(
		!failures.length,
		`${failures.length} finding(s) in bundled themes:\n  ${failures.join("\n  ")}`,
	);
});

// The guard above is only worth something if it fires: collapse two fills in every
// bundled theme and mode, and the check must name exactly that pair.
test("bundled themes: two fills set equal are reported, naming mode and both paths", () => {
	for (const [name, theme] of themes) {
		// already failing the test above, which names it; don't report it twice
		if (lintThemeSchema(theme).length) continue;
		for (const mode of ["light", "dark"] as const) {
			const broken = structuredClone(theme);
			const schema = broken[mode];
			if (!schema) continue;
			const { paired } = schema.colors.role;
			paired["surface-1"] = {
				...paired.muted,
				foreground: paired.surface.foreground,
			};
			const findings = lintThemeSchema(broken).filter(
				(f) => f.rule === "fill-collapse",
			);
			assert.deepEqual(
				findings.map((f) => [f.mode, f.paths]),
				[[mode, ["colors.role.paired.muted", "colors.role.paired.surface-1"]]],
				`${name} ${mode}`,
			);
		}
	}
});
