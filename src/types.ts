/** Base color value with optional pseudo states */
export type ColorValue = {
	DEFAULT: string;
	hover?: string;
	active?: string;
};

/** Color pair enforcing the -foreground convention, with optional pseudo states */
export type ColorPair = {
	DEFAULT: string;
	foreground: string;
	hover?: string;
	active?: string;
	foregroundHover?: string;
	foregroundActive?: string;
};

/** Single color: either a plain string or an object with pseudo states */
export type SingleColor = string | ColorValue;

/**
 * Known intent color keys (required). Two kinds: `primary` and `accent` are the
 * brand, free to take any hue; `destructive`, `warning` and `success` are
 * semantic, each meaning one thing in every theme.
 */
export type IntentColorKey = "primary" | "accent" | "destructive" | "warning" | "success";

/**
 * Known intent color keys (optional). `info` is the fourth semantic intent,
 * neutral information: a state that is in hand, neither good news nor a
 * warning. Optional in the type so a schema written before it existed still
 * compiles; all bundled themes ship it. A schema without it generates no
 * `info` tokens, so a consumer styling `info` for arbitrary schemas
 * references them with a fallback, e.g.
 * `var(--{prefix}color-info, var(--{prefix}color-accent))`.
 */
export type IntentOptionalKey = "info";

/** Known role color keys (paired, required) */
export type RolePairedKey = "background" | "muted" | "surface";

/**
 * Known role color keys (paired, optional). These are recommended conventions
 * — all bundled themes ship `surface-1` as an extra elevation — but not
 * required. Additional arbitrary string keys are also allowed via the
 * {@link WithKnown} escape hatch.
 */
export type RolePairedOptionalKey = "surface-1";

/** Known role color keys (single value) */
export type RoleSingleKey = "foreground" | "border" | "input" | "ring";

/** Helper: require known keys, allow additional */
export type WithRequired<TRequired extends string, TValue> = Record<TRequired, TValue> &
	Record<string, TValue>;

/** Helper: partial known keys, allow additional */
export type WithOptional<TKnown extends string, TValue> = Partial<
	Record<TKnown, TValue>
> &
	Record<string, TValue>;

/**
 * Helper: require some known keys, offer others as optional, and allow any
 * additional string keys. Used for collections like `intent` and `role.paired`
 * where certain keys are mandatory and others are conventional but not required.
 */
export type WithKnown<
	TRequired extends string,
	TOptional extends string,
	TValue,
> = Record<TRequired, TValue> &
	Partial<Record<TOptional, TValue>> &
	Record<string, TValue>;

/**
 * Complete token schema for a single mode (light or dark). Completeness is
 * load-bearing, not ceremonial: the generator derives tokens whose values
 * reference `--{prefix}color-background` (every `surface-{intent}` token) and
 * `--{prefix}color-foreground` (role hover/active derivation), and only
 * `role.paired.background` / `role.single.foreground` declare those. A sparse
 * schema would generate a stylesheet that references tokens it never declares.
 * To override parts of an existing theme, use `mergeThemeSchema` with a
 * {@link ThemeSchemaOverrides} instead of passing a partial schema here.
 *
 * Defines intent colors (primary, accent, destructive, warning, success
 * required; info optional), role paired colors (background, muted, surface
 * required; surface-1 optional — each with a foreground), and role single
 * colors (foreground, border, input, ring).
 */
export type TokenSchema = {
	colors: {
		intent: WithKnown<IntentColorKey, IntentOptionalKey, ColorPair>;
		role: {
			paired: WithKnown<RolePairedKey, RolePairedOptionalKey, ColorPair>;
			single: WithRequired<RoleSingleKey, SingleColor>;
		};
	};
};

/**
 * Sparse single-mode overrides for `mergeThemeSchema` — NOT accepted by
 * `generateCssTokens`; merge it over a complete {@link TokenSchema} first.
 *
 * Deliberately carries no index signatures (unlike {@link TokenSchema}), so a
 * typo'd key in an override literal is a compile error instead of a silently
 * minted junk token. To introduce a genuinely new key, author it on the base
 * schema object (e.g. `{ ...base.light.colors.intent, brand: … }`) rather than
 * through an override. The same holds for a known optional key the base lacks
 * (`info`, `surface-1`): an override replaces it where the base has it, and
 * never adds it.
 */
export type TokenSchemaOverrides = {
	colors?: {
		intent?: Partial<Record<IntentColorKey | IntentOptionalKey, ColorPair>>;
		role?: {
			paired?: Partial<Record<RolePairedKey | RolePairedOptionalKey, ColorPair>>;
			single?: Partial<Record<RoleSingleKey, SingleColor>>;
		};
	};
};

/**
 * Sparse theme overrides for `mergeThemeSchema` — NOT accepted by
 * `generateThemeCss`; merge it over a complete {@link ThemeSchema} first.
 * An absent or empty mode leaves the base mode unchanged.
 */
export type ThemeSchemaOverrides = {
	light?: TokenSchemaOverrides;
	dark?: TokenSchemaOverrides;
};

/** Generated CSS token key-value pairs (without the `--` prefix on keys). */
export type GeneratedTokens = Record<string, string>;

/** A complete theme definition with required light mode and optional dark mode */
export type ThemeSchema = { light: TokenSchema; dark?: TokenSchema };
