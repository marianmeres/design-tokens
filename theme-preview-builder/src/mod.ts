// Re-export the @marianmeres/vanilla reactive-DOM toolkit so the single
// preview bundle carries both libraries — the builder UI is authored with it.
export * from "@marianmeres/vanilla";

export { flipThemeSchema } from "../../src/flip.ts";
export { generateCssTokens, toCssString } from "../../src/generate.ts";
export * as themes from "../../src/themes/mod.ts";
export type {
	ColorPair,
	ColorValue,
	SingleColor,
	ThemeSchema,
	TokenSchema,
} from "../../src/types.ts";
// Text contrast by WCAG 2, on the pairs a theme is typically read in (the Contrast view).
export {
	CONTRAST_GROUPS,
	CONTRAST_LEVEL_LABELS,
	checkThemeContrast,
	formatRatio,
} from "./contrast.ts";
// The recipe: a whole theme derived from five choices (the builder's "Build a theme").
export {
	accentOptions,
	buildRecipeTheme,
	CHROMATIC_FAMILIES,
	NEUTRAL_FAMILIES,
	recipeFromParams,
	recipeFromTheme,
	recipeToParams,
	suggestRecipeName,
	textGrey,
	withAccentFamily,
	withNeutralFamily,
	withPrimaryFamily,
} from "./recipe.ts";

import { formatColor, parseColor, rgba } from "../../src/color.ts";
import { colors } from "../../src/colors.ts";
import { infoBlue08, infoBlue11 } from "../../src/themes/_info.ts";
import type { SingleColor, ThemeSchema } from "../../src/types.ts";

export { colors };

/**
 * Families the pickers offer beyond the Tailwind palette: the blues the bundled themes
 * draw `info` in (`src/themes/_info.ts`). Keyed by the name a picker shows; `ref` is how
 * a theme file spells the family.
 */
const EXTRA_FAMILIES = {
	"info-blue-08": { ref: "infoBlue08", ramp: infoBlue08 },
	"info-blue-11": { ref: "infoBlue11", ramp: infoBlue11 },
} as const;

/** A family is one colour (`black`, `white`) or a ramp of shades. */
type ColorsMap = Record<string, string | Record<string, string>>;

/**
 * What the pickers look a colour up in: `colors` (first, so a hex both hold keeps its
 * Tailwind name) and the extra families.
 */
export const palette: ColorsMap = {
	...colors,
	...Object.fromEntries(
		Object.entries(EXTRA_FAMILIES).map(([name, { ramp }]) => [name, ramp]),
	),
};

/**
 * Build a hex → name reverse map (e.g. "#2563eb" → "blue-600"). Where two families
 * carry one hex (`zinc-50` and `neutral-50` are both `#fafafa`), the first one wins:
 * a family listed in `prefer`, else the palette's own order.
 *
 * @param c - The palette to name colours from
 * @param prefer - Families to name a shared hex by, e.g. the ones a theme is built from
 */
export function buildHexToNameMap(
	c: ColorsMap,
	prefer: readonly string[] = [],
): Map<string, string> {
	const map = new Map<string, string>();
	const families = [...prefer.filter((family) => family in c), ...Object.keys(c)];
	for (const family of families) {
		const value = c[family];
		if (typeof value === "string") {
			// black, white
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

/**
 * Parse a translucent color (`border`, `ring`) into its opaque base hex + alpha
 * percentage. Reads what the `rgba()` schema helper emits — `rgba(r, g, b, a)` —
 * and the older `color-mix(in srgb, #hex N%, transparent)` spelling. Returns null
 * for an opaque or unparseable value.
 */
export function parseAlphaValue(v: string): { hex: string; percent: number } | null {
	const m = v.match(/color-mix\(in srgb,\s*(#[0-9a-fA-F]+)\s+(\d+)%,\s*transparent\)/);
	if (m) return { hex: m[1], percent: parseInt(m[2], 10) };
	const c = parseColor(v);
	if (!c || c.a >= 1) return null;
	return { hex: formatColor({ ...c, a: 1 }), percent: Math.round(c.a * 100) };
}

/** Build a translucent value the way theme schemas spell it (`rgba()`, never `color-mix()`). */
export function buildAlphaValue(hex: string, percent: number): string {
	return rgba(hex, percent / 100);
}

/** Get hex for a family+shade selection */
export function hexForSelection(
	c: ColorsMap,
	family: string,
	shade: number | null,
): string | null {
	const fam = c[family];
	if (typeof fam === "string") return fam;
	if (fam && shade !== null) return fam[String(shade)] ?? null;
	return null;
}

/** Reverse-lookup hex → { family, shade } */
export function selectionForHex(
	hex: string,
	hexToName: Map<string, string>,
): { family: string; shade: number | null } | null {
	const name = hexToName.get(hex.toLowerCase());
	if (!name) return null;
	if (name === "black" || name === "white") {
		return { family: name, shade: null };
	}
	const idx = name.lastIndexOf("-");
	return {
		family: name.substring(0, idx),
		shade: parseInt(name.substring(idx + 1), 10),
	};
}

// Helper: format an opaque hex as a palette reference for TS export
function hexRef(hex: string, hexToName: Map<string, string>): string {
	const sel = selectionForHex(hex, hexToName);
	if (!sel) return `"${hex}"`;
	if (sel.shade === null) return `colors.${sel.family}`;
	const extra = EXTRA_FAMILIES[sel.family as keyof typeof EXTRA_FAMILIES];
	return `${extra ? extra.ref : `colors.${sel.family}`}[${sel.shade}]`;
}

// Helper: format any color value for TS export; translucent ones become rgba(ref, a)
function colorRef(value: string, hexToName: Map<string, string>): string {
	const alpha = parseAlphaValue(value);
	if (alpha) return `rgba(${hexRef(alpha.hex, hexToName)}, ${alpha.percent / 100})`;
	return hexRef(value, hexToName);
}

// Helper: format a SingleColor for TS export
function singleColorToTs(val: SingleColor, hexToName: Map<string, string>): string {
	if (typeof val === "string") return colorRef(val, hexToName);
	const parts: string[] = [];
	parts.push(`DEFAULT: ${colorRef(val.DEFAULT, hexToName)}`);
	if (val.hover) parts.push(`hover: ${colorRef(val.hover, hexToName)}`);
	if (val.active) {
		parts.push(`active: ${colorRef(val.active, hexToName)}`);
	}
	return `{\n\t\t\t\t\t${parts.join(",\n\t\t\t\t\t")},\n\t\t\t\t}`;
}

/**
 * TypeScript theme source for the unedited flip of a bundled theme: the derived file
 * (`flipThemeSchema(<source>)`), not a copy of its values. A plain flip is not bundled;
 * this is the starting point for a tuned one (wrap it in `mergeThemeSchema`).
 *
 * @param sourceName - The bundled theme's camelCase name, e.g. `"cyanViolet"`
 */
export function flippedThemeToTypeScript(sourceName: string): string {
	const file = sourceName.replace(/([A-Z])/g, "-$1").toLowerCase();
	return `import { flipThemeSchema } from "../flip.ts";
import type { ThemeSchema } from "../types.ts";
import ${sourceName} from "./${file}.ts";

const theme: ThemeSchema = flipThemeSchema(${sourceName});

export default theme;
`;
}

/** Generate TypeScript theme source code from a ThemeSchema */
export function themeToTypeScript(
	schema: ThemeSchema,
	hexToName: Map<string, string>,
): string {
	function modeToTs(mode: "light" | "dark"): string {
		const s = mode === "light" ? schema.light : schema.dark;
		if (!s) return "";

		const intentLines: string[] = [];
		for (const [key, pair] of Object.entries(s.colors.intent)) {
			const parts = [
				`DEFAULT: ${colorRef(pair.DEFAULT, hexToName)}`,
				`foreground: ${colorRef(pair.foreground, hexToName)}`,
			];
			intentLines.push(
				`\t\t\t${key}: {\n\t\t\t\t${parts.join(",\n\t\t\t\t")},\n\t\t\t}`,
			);
		}

		const pairedLines: string[] = [];
		for (const [key, pair] of Object.entries(s.colors.role.paired)) {
			const parts = [
				`DEFAULT: ${colorRef(pair.DEFAULT, hexToName)}`,
				`foreground: ${colorRef(pair.foreground, hexToName)}`,
			];
			const qkey = key.includes("-") ? `"${key}"` : key;
			pairedLines.push(
				`\t\t\t\t${qkey}: {\n\t\t\t\t\t${parts.join(
					",\n\t\t\t\t\t",
				)},\n\t\t\t\t}`,
			);
		}

		const singleLines: string[] = [];
		for (const [key, val] of Object.entries(s.colors.role.single)) {
			singleLines.push(`\t\t\t\t${key}: ${singleColorToTs(val, hexToName)}`);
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

	// the extra families live beside the themes, and are imported only when used
	const extraImports = Object.values(EXTRA_FAMILIES)
		.filter(({ ref }) => `${lightTs}${darkTs}`.includes(`${ref}[`))
		.map(({ ref }) => `import { ${ref} } from "./_info.ts";\n`)
		.join("");

	let out = `import type { ThemeSchema } from "../types.ts";
import { colors } from "../colors.ts";
import { rgba } from "../color.ts";
${extraImports}
${lightTs}
`;

	if (darkTs) {
		out += `\n${darkTs}\n`;
	}

	out += `\nconst theme: ThemeSchema = { light${
		schema.dark ? ", dark" : ""
	} };\n\nexport default theme;\n`;

	return out;
}
