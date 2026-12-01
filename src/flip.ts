import { evaluateColorExpression, formatColor } from "./color.ts";
import type { SingleColor, ThemeSchema, TokenSchema } from "./types.ts";

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * The `ring` of a flipped mode: the new primary's colour at the alpha the ring had.
 *
 * A plain string stays a plain string and an object stays an object, because the
 * generator derives hover/active for the object form only. The object comes back with
 * its `DEFAULT` alone: an explicit `hover` / `active` was authored for the old colour
 * (the reason `mergeThemeSchema` replaces whole entries too). A ring or a primary that
 * is not a literal colour (`var()`, `currentColor`) has no alpha or colour to carry
 * over, so the ring is returned unchanged.
 */
function flipRing(ring: SingleColor, primary: unknown): SingleColor {
	const current = isPlainObject(ring) ? ring.DEFAULT : ring;
	if (typeof current !== "string" || typeof primary !== "string") return ring;
	const from = evaluateColorExpression(current);
	const to = evaluateColorExpression(primary);
	if (!from || !to) return ring;
	const value = formatColor({ ...to, a: from.a });
	return isPlainObject(ring) ? { DEFAULT: value } : value;
}

/** Flip one mode: clone it, exchange the two brand entries, repoint the ring. */
function flipMode(mode: TokenSchema, path: string): TokenSchema {
	const intent: unknown = (mode as { colors?: { intent?: unknown } })?.colors?.intent;
	for (const key of ["primary", "accent"]) {
		if (!isPlainObject(intent) || !isPlainObject(intent[key])) {
			throw new Error(
				`flipThemeSchema: "${path}.colors.intent.${key}" is missing. ` +
					`A flip needs both "primary" and "accent" in every mode.`,
			);
		}
	}
	const flipped = structuredClone(mode);
	const { primary, accent } = flipped.colors.intent;
	// Assigned in place, so the two keys keep their position and the generated
	// tokens keep their order.
	flipped.colors.intent.primary = accent;
	flipped.colors.intent.accent = primary;
	const single: unknown = flipped.colors.role?.single;
	if (isPlainObject(single) && single.ring !== undefined) {
		single.ring = flipRing(single.ring as SingleColor, accent.DEFAULT);
	}
	return flipped;
}

/**
 * Swap a theme's two brand roles, returning a new complete {@link ThemeSchema}:
 * what was `accent` becomes `primary` and the other way round, in every mode. The
 * supported way to express "bundled theme X, flipped". The theme passed in is never
 * mutated.
 *
 * Two things change per mode and nothing else:
 *
 * - `colors.intent.primary` and `colors.intent.accent` exchange their **whole
 *   entries**, so each colour keeps its own `foreground` and any explicit
 *   `hover` / `active` states.
 * - `colors.role.single.ring` follows the primary: it becomes the new primary's
 *   colour at the alpha the ring already had. An explicit ring `hover` / `active`
 *   is dropped, and a ring or primary that is not a literal colour (`var()`,
 *   `currentColor`) leaves the ring as it was.
 *
 * Because whole entries move, the generated stylesheet carries the same values as
 * the source theme's, with the `primary` and `accent` token names exchanged; only
 * the `ring` tokens get new values. No colour pair is new, so no contrast ratio
 * changes. What changes is which pair carries the primary's job. An accent is often
 * authored brighter than a primary (white text on a 500 shade), which is tolerable
 * on an accent and weak on the main button, so look at the flipped theme before
 * shipping it. To adjust the result, merge over it:
 * `mergeThemeSchema(flipThemeSchema(theme), overrides)`.
 *
 * @param theme - A complete theme (e.g. a bundled theme from `./themes`)
 * @throws If the theme has no `light` mode, or a mode lacks `primary` or `accent`
 *
 * @example
 * ```ts
 * import { indigoAmber } from "@marianmeres/design-tokens/themes";
 * import { flipThemeSchema, generateThemeCss } from "@marianmeres/design-tokens";
 *
 * // amber primary, indigo accent
 * const css = generateThemeCss(flipThemeSchema(indigoAmber), "app-");
 * ```
 */
export function flipThemeSchema(theme: ThemeSchema): ThemeSchema {
	if (!isPlainObject(theme) || !isPlainObject(theme.light)) {
		throw new Error(
			`flipThemeSchema: "theme" must be a complete ThemeSchema with a ` +
				`"light" mode (e.g. a bundled theme).`,
		);
	}
	return {
		light: flipMode(theme.light, "light"),
		...(theme.dark ? { dark: flipMode(theme.dark, "dark") } : {}),
	};
}
