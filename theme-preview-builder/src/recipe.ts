/**
 * The preview builder's theme recipe: five choices (primary, accent, the family the
 * surfaces are drawn in, a grey or a colour, and two page options) from which a complete
 * `ThemeSchema` is derived. Text steps, the semantic intents, `info`, `border`, `ring`,
 * `input` and the whole dark mode follow from the choices by fixed rules, so every recipe
 * gives a theme that passes `lintThemeSchema`, holds its text contrast and keeps its
 * semantic colours apart. `tests/recipe.test.ts` builds every combination and checks
 * that.
 *
 * Every colour comes from the palette (`colors`) or from the `info` ramps, so a built
 * theme exports by name like a hand-written one.
 *
 * Internal to the preview builder: this is authoring-time tooling and not part of the
 * package's public API.
 *
 * @module
 */

import { parseColor, type Rgba, rgba, srgbToOklab } from "../../src/color.ts";
import { colors } from "../../src/colors.ts";
import { infoBlue08, infoBlue11 } from "../../src/themes/_info.ts";
import type { ColorPair, ThemeSchema, TokenSchema } from "../../src/types.ts";

// ── the choices ─────────────────────────────────────────────────────────────

/** Every step of a palette ramp, light to dark. */
export const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;

/** The palette's coloured families, in hue order from red. */
export const CHROMATIC_FAMILIES = [
	"red",
	"orange",
	"amber",
	"yellow",
	"lime",
	"green",
	"emerald",
	"teal",
	"cyan",
	"sky",
	"blue",
	"indigo",
	"violet",
	"purple",
	"fuchsia",
	"pink",
	"rose",
] as const;

/** The palette's grey families: cool to warm, then the green and the purple grey. */
export const NEUTRAL_FAMILIES = [
	"slate",
	"gray",
	"mist",
	"zinc",
	"neutral",
	"stone",
	"taupe",
	"olive",
	"mauve",
] as const;

/** One step of a ramp. */
export type Shade = (typeof SHADES)[number];
/** A coloured palette family. */
export type ChromaticFamily = (typeof CHROMATIC_FAMILIES)[number];
/** A grey palette family. */
export type NeutralFamily = (typeof NEUTRAL_FAMILIES)[number];
/** Any family a brand colour can come from. */
export type RecipeFamily = ChromaticFamily | NeutralFamily;

/** A brand colour: one step of one family. */
export type RecipeColor = { family: RecipeFamily; shade: Shade };

/** The choices a theme is built from. */
export type Recipe = {
	/** The main brand colour, as painted in light mode. */
	primary: RecipeColor;
	/** The second brand colour, as painted in light mode. */
	accent: RecipeColor;
	/**
	 * The family the surfaces are drawn in. A grey carries the surfaces and the text of
	 * both modes. A colour tints light mode's surfaces; the text, and dark mode unless it
	 * is `coloured`, are drawn in the grey nearest its hue ({@link textGrey}).
	 */
	neutral: RecipeFamily;
	/**
	 * Light mode's page: pure white, or the neutral's lightest step. Under a coloured
	 * `neutral` the layers above a white page are a step lighter too, so `white` is the
	 * gentle tint and `tinted` the full one.
	 */
	page: "white" | "tinted";
	/**
	 * Dark mode's page: the grey's 900 (`soft`) or its 950 (`deep`), or, under a coloured
	 * `neutral` only, that colour's own 950 (`coloured`).
	 */
	dark: "soft" | "deep" | "coloured";
};

/** A semantic intent the recipe picks a colour for. */
export type SemanticIntent = "destructive" | "warning" | "success";

/** Any intent a theme paints a fill for. */
export type IntentName = "primary" | "accent" | SemanticIntent | "info";

/** One of the four surface layers. */
export type SurfaceLayer = "background" | "muted" | "surface" | "surface-1";

/**
 * A semantic colour that could not be moved clearly away from a brand colour. The theme
 * still builds; the finding says what will look alike.
 */
export type BrandFinding = {
	/** The semantic intent that sits close to the brand. */
	intent: SemanticIntent;
	/** The family the intent was drawn in (the furthest one available). */
	family: ChromaticFamily;
	/** The brand role it is close to. */
	against: "primary" | "accent";
	/** ΔE_OK between the two families, at the intent's own step. */
	distance: number;
	/** One sentence for the builder to show. */
	message: string;
};

/**
 * An intent fill that is hard to make out on a surface layer of one mode: a red button
 * on a red-tinted card, a grey button on a card of its own grey. The theme still builds.
 */
export type SurfaceFinding = {
	/** The intent whose fill sits close to a surface. */
	intent: IntentName;
	against: "surface";
	/** The mode it happens in. */
	mode: "light" | "dark";
	/** The nearest layer. */
	layer: SurfaceLayer;
	/** ΔE_OK between the intent's fill and the layer's. */
	distance: number;
	/** One sentence for the builder to show. */
	message: string;
};

/** Something a recipe could not keep apart; `against` tells the two kinds from each other. */
export type RecipeFinding = BrandFinding | SurfaceFinding;

/** What {@link buildRecipeTheme} returns. */
export type BuiltRecipe = {
	/** The complete theme, light and dark. */
	theme: ThemeSchema;
	/** Collisions that could not be avoided; empty for most recipes. */
	findings: RecipeFinding[];
};

/** How an accent relates to the primary, by hue. */
export type AccentGroupId =
	| "opposite"
	| "apart"
	| "near"
	| "neighbour"
	| "any"
	| "neutral";

/** One accent the builder offers. */
export type AccentOption = {
	family: RecipeFamily;
	/**
	 * `ok`: pick freely. `caution`: it builds, with the findings in `reason`.
	 * `blocked`: it cannot be told from the primary.
	 */
	status: "ok" | "caution" | "blocked";
	/** Why the option is not `ok`. */
	reason?: string;
};

/** A group of accents sharing a relationship to the primary. */
export type AccentGroup = { id: AccentGroupId; label: string; options: AccentOption[] };

// ── thresholds ──────────────────────────────────────────────────────────────

/** Text on a fill reaches this WCAG ratio (AA for body text). */
export const TEXT_CONTRAST = 4.5;
/**
 * The label on a brand or semantic fill reaches this ratio: white where white does,
 * otherwise black (the rule the bundled themes' `info` follows).
 */
export const FILL_LABEL_CONTRAST = 3;
/** A brand fill reaches this ratio against the dark page, so it does not sink into it. */
export const DARK_FILL_CONTRAST = 3;
/** A semantic family this far (ΔE_OK) from both brand families reads as its own colour. */
export const MIN_SEMANTIC_DISTANCE = 0.08;
/** Two brand families closer than this (ΔE_OK at 500) cannot be told apart. */
export const MIN_ACCENT_DISTANCE = 0.06;
/** An intent fill closer than this (ΔE_OK) to a surface layer is hard to make out on it. */
export const MIN_SURFACE_DISTANCE = 0.08;
/** `info` keeps this distance (ΔE_OK) from the theme's grey and, where it can, the brand. */
const MIN_INFO_DISTANCE = 0.05;
/** Below this OKLCH chroma a neutral family has no undertone worth following. */
const MIN_UNDERTONE_CHROMA = 0.01;

// ── colour maths ────────────────────────────────────────────────────────────

type Ramp = Record<Shade, string>;

const WHITE: string = colors.white;
const BLACK: string = colors.black;

const ramp = (family: RecipeFamily): Ramp => colors[family];

/**
 * Parsed colours and what the rules read off them, kept: the same few hundred palette
 * values are compared over and over.
 */
const PARSED = new Map<string, Rgba>();
const OKLAB = new Map<string, [number, number, number]>();
const LUMINANCE = new Map<string, number>();

function rgb(value: string): Rgba {
	let parsed = PARSED.get(value);
	if (!parsed) {
		parsed = parseColor(value) ?? undefined;
		if (!parsed) throw new TypeError(`Unparseable color: ${value}`);
		PARSED.set(value, parsed);
	}
	return parsed;
}

function oklab(value: string): [number, number, number] {
	let lab = OKLAB.get(value);
	if (!lab) {
		const { r, g, b } = rgb(value);
		lab = srgbToOklab(r, g, b);
		OKLAB.set(value, lab);
	}
	return lab;
}

/** Euclidean distance in OKLab, as `lintThemeSchema` measures fills. */
function deltaE(x: string, y: string): number {
	const [l1, a1, b1] = oklab(x);
	const [l2, a2, b2] = oklab(y);
	return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

function luminance(value: string): number {
	let y = LUMINANCE.get(value);
	if (y === undefined) {
		const { r, g, b } = rgb(value);
		const lin = (c: number) =>
			c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
		y = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
		LUMINANCE.set(value, y);
	}
	return y;
}

/** WCAG 2 contrast ratio. */
function contrast(x: string, y: string): number {
	const p = luminance(x);
	const q = luminance(y);
	return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05);
}

/** OKLCH chroma and hue (degrees) of a family, read at its 500 step. */
function chromaAndHue(family: RecipeFamily): { chroma: number; hue: number } {
	const [, a, b] = oklab(ramp(family)[500]);
	return {
		chroma: Math.hypot(a, b),
		hue: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360,
	};
}

/** The angle between two hues, `0..180`. */
function hueDistance(h1: number, h2: number): number {
	const d = Math.abs(h1 - h2) % 360;
	return d > 180 ? 360 - d : d;
}

/** How far apart two families are, at one step of both. */
function familyDistance(x: RecipeFamily, y: RecipeFamily, step: Shade): number {
	return deltaE(ramp(x)[step], ramp(y)[step]);
}

/** Whether a family is one of the greys. */
export function isNeutralFamily(family: string): family is NeutralFamily {
	return (NEUTRAL_FAMILIES as readonly string[]).includes(family);
}

function isChromaticFamily(family: string): family is ChromaticFamily {
	return (CHROMATIC_FAMILIES as readonly string[]).includes(family);
}

function isRecipeFamily(family: string): family is RecipeFamily {
	return isNeutralFamily(family) || isChromaticFamily(family);
}

function isShade(value: number): value is Shade {
	return (SHADES as readonly number[]).includes(value);
}

/** One answer per family, read on every build: kept. */
const TEXT_GREYS = new Map<RecipeFamily, NeutralFamily>();

/**
 * The grey a surface family's text is written in, and its `soft` and `deep` dark pages
 * are drawn in: the family itself when it is a grey, otherwise the grey whose undertone
 * is nearest its hue (`orange` reads on `taupe`, `teal` on `mist`, `blue` on `slate`).
 * Text in the colour itself would have to sit at its 700 to be readable, which is a
 * saturated colour and not a muted one.
 */
export function textGrey(family: RecipeFamily): NeutralFamily {
	if (isNeutralFamily(family)) return family;
	let grey = TEXT_GREYS.get(family);
	if (!grey) {
		const { hue } = chromaAndHue(family);
		const distance = (g: NeutralFamily) => hueDistance(chromaAndHue(g).hue, hue);
		grey = NEUTRAL_FAMILIES.filter(
			(g) => chromaAndHue(g).chroma >= MIN_UNDERTONE_CHROMA,
		).reduce((x, y) => (distance(y) < distance(x) ? y : x));
		TEXT_GREYS.set(family, grey);
	}
	return grey;
}

/** A recipe whose choices agree: only a coloured `neutral` has a `coloured` dark page. */
function settled(recipe: Recipe): Recipe {
	return recipe.dark === "coloured" && isNeutralFamily(recipe.neutral)
		? { ...recipe, dark: "deep" }
		: recipe;
}

/** The next lighter step, or the same step at the light end. */
function lighter(shade: Shade): Shade {
	return SHADES[Math.max(0, SHADES.indexOf(shade) - 1)];
}

/** The step at the same distance from the other end of the ramp (`800` ↔ `200`). */
function mirrored(shade: Shade): Shade {
	return SHADES[SHADES.length - 1 - SHADES.indexOf(shade)];
}

// ── defaults ────────────────────────────────────────────────────────────────

/** The step a brand colour starts at: a coloured primary at 600, an accent at 500. */
export function defaultShade(role: "primary" | "accent", family: RecipeFamily): Shade {
	if (isNeutralFamily(family)) return role === "primary" ? 800 : 600;
	return role === "primary" ? 600 : 500;
}

/** Whether an accent family cannot be told from the primary, and why. */
function blockedReason(primary: RecipeFamily, accent: RecipeFamily): string | null {
	if (primary === accent) return "The same colour as the primary.";
	if (familyDistance(primary, accent, 500) < MIN_ACCENT_DISTANCE) {
		return `Too close to ${primary} to tell the two apart.`;
	}
	return null;
}

/**
 * The accent a primary gets before one is picked: for a coloured primary, the family
 * nearest its exact opposite on the hue wheel; for a grey one, the colour its own
 * undertone leans to (`slate` leans blue), or blue when it has none. An accent that
 * would leave a semantic colour close to it is passed over while another is free.
 */
export function defaultAccentFamily(primary: RecipeFamily): RecipeFamily {
	let accent = DEFAULT_ACCENTS.get(primary);
	if (!accent) {
		accent = findDefaultAccent(primary);
		DEFAULT_ACCENTS.set(primary, accent);
	}
	return accent;
}

/** One answer per primary family, and finding it builds a theme per candidate: kept. */
const DEFAULT_ACCENTS = new Map<RecipeFamily, RecipeFamily>();

function findDefaultAccent(primary: RecipeFamily): RecipeFamily {
	const { chroma, hue } = chromaAndHue(primary);
	const open = CHROMATIC_FAMILIES.filter((f) => !blockedReason(primary, f));
	const quiet = open.filter((f) => !accentFindings(startingRecipe(primary, f)).length);
	const families = quiet.length ? quiet : open;
	if (isNeutralFamily(primary)) {
		if (chroma < MIN_UNDERTONE_CHROMA && families.includes("blue")) return "blue";
		return byHue(families, hue, "nearest");
	}
	return byHue(families, hue, "furthest");
}

function byHue(
	families: readonly ChromaticFamily[],
	hue: number,
	pick: "nearest" | "furthest",
): ChromaticFamily {
	const sign = pick === "nearest" ? 1 : -1;
	return [...families].sort(
		(x, y) =>
			sign *
			(hueDistance(chromaAndHue(x).hue, hue) -
				hueDistance(chromaAndHue(y).hue, hue)),
	)[0];
}

/** A primary and an accent family at their default steps, every other choice at its default. */
function startingRecipe(primary: RecipeFamily, accent: RecipeFamily): Recipe {
	return {
		primary: { family: primary, shade: defaultShade("primary", primary) },
		accent: { family: accent, shade: defaultShade("accent", accent) },
		neutral: defaultNeutral(primary),
		page: "white",
		dark: "soft",
	};
}

/** The findings a recipe's accent is the cause of (the primary's own are not its doing). */
function accentFindings(recipe: Recipe): RecipeFinding[] {
	return buildRecipeTheme(recipe).findings.filter(
		(f) =>
			f.against === "accent" || (f.against === "surface" && f.intent === "accent"),
	);
}

/**
 * The family the surfaces start in: plain grey under a coloured primary, the primary's
 * own family under a grey one.
 */
export function defaultNeutral(primary: RecipeFamily): NeutralFamily {
	return isNeutralFamily(primary) ? primary : "neutral";
}

/** The recipe a primary family alone gives: every other choice at its default. */
export function defaultRecipe(primary: RecipeFamily): Recipe {
	return startingRecipe(primary, defaultAccentFamily(primary));
}

/** A brand colour moved to another family: the step stays unless the kind of family changes. */
function moved(
	role: "primary" | "accent",
	current: RecipeColor,
	family: RecipeFamily,
): RecipeColor {
	const sameKind = isNeutralFamily(current.family) === isNeutralFamily(family);
	return { family, shade: sameKind ? current.shade : defaultShade(role, family) };
}

/**
 * A recipe with another primary family. Choices still at the old primary's default
 * follow the new one; choices that were changed stay, unless the accent can no longer be
 * told from the new primary.
 */
export function withPrimaryFamily(recipe: Recipe | null, family: RecipeFamily): Recipe {
	if (!recipe) return defaultRecipe(family);
	const old = recipe.primary.family;
	const accentUntouched = recipe.accent.family === defaultAccentFamily(old);
	const accentFamily =
		accentUntouched || blockedReason(family, recipe.accent.family)
			? defaultAccentFamily(family)
			: recipe.accent.family;
	return {
		...recipe,
		primary: moved("primary", recipe.primary, family),
		accent: moved("accent", recipe.accent, accentFamily),
		neutral:
			recipe.neutral === defaultNeutral(old)
				? defaultNeutral(family)
				: recipe.neutral,
	};
}

/** A recipe with another accent family. */
export function withAccentFamily(recipe: Recipe, family: RecipeFamily): Recipe {
	return { ...recipe, accent: moved("accent", recipe.accent, family) };
}

/**
 * A recipe with its surfaces in another family. A `coloured` dark page becomes `deep`
 * under a grey, the same steps of the ramp.
 */
export function withNeutralFamily(recipe: Recipe, family: RecipeFamily): Recipe {
	return settled({ ...recipe, neutral: family });
}

// ── the accent step ─────────────────────────────────────────────────────────

const GROUP_LABELS: Record<AccentGroupId, string> = {
	opposite: "Opposite",
	apart: "Apart",
	near: "Near",
	neighbour: "Neighbouring",
	any: "Colours",
	neutral: "Neutral",
};

function accentGroupId(distance: number): AccentGroupId {
	if (distance >= 135) return "opposite";
	if (distance >= 75) return "apart";
	if (distance >= 30) return "near";
	return "neighbour";
}

/**
 * Every accent the builder offers for a recipe's primary, grouped by hue relationship:
 * the opposite quarter of the wheel first (the strongest pairing, and the one most
 * bundled themes use), then decreasing distance, then the greys. Nothing is hidden for
 * a harmony rule. An option is `blocked` only when it cannot be told from the primary,
 * and marked `caution` when a semantic colour would sit close to the brand.
 */
export function accentOptions(recipe: Recipe): AccentGroup[] {
	const primary = recipe.primary.family;
	const option = (family: RecipeFamily): AccentOption => {
		const blocked = blockedReason(primary, family);
		if (blocked) return { family, status: "blocked", reason: blocked };
		const findings = accentFindings(withAccentFamily(recipe, family));
		if (!findings.length) return { family, status: "ok" };
		return {
			family,
			status: "caution",
			reason: findings.map((f) => f.message).join(" "),
		};
	};

	const groups: AccentGroup[] = [];
	const add = (id: AccentGroupId, families: readonly RecipeFamily[]): void => {
		if (!families.length) return;
		groups.push({ id, label: GROUP_LABELS[id], options: families.map(option) });
	};

	if (isNeutralFamily(primary)) {
		// a grey has no hue to relate to: every colour goes with it
		add("any", CHROMATIC_FAMILIES);
	} else {
		const hue = chromaAndHue(primary).hue;
		const distance = (f: ChromaticFamily) => hueDistance(chromaAndHue(f).hue, hue);
		const others = CHROMATIC_FAMILIES.filter((f) => f !== primary).sort(
			(x, y) => distance(y) - distance(x),
		);
		for (const id of ["opposite", "apart", "near", "neighbour"] as const) {
			add(
				id,
				others.filter((f) => accentGroupId(distance(f)) === id),
			);
		}
	}
	add("neutral", NEUTRAL_FAMILIES);
	return groups;
}

// ── building the theme ──────────────────────────────────────────────────────

type Mode = "light" | "dark";
type BrandRole = "primary" | "accent";

const MODES = ["light", "dark"] as const;
const BRAND_ROLES = ["primary", "accent"] as const;

/**
 * The semantic intents: the families each may be drawn in, preferred first, and per mode
 * the step it takes plus one darker step to fall back on when the first sits beside a
 * brand colour (`orange-400` beside an `amber-500` accent).
 */
const SEMANTIC: Record<
	SemanticIntent,
	{
		families: readonly ChromaticFamily[];
		steps: Record<Mode, readonly [Shade, Shade]>;
	}
> = {
	destructive: {
		families: ["red", "rose"],
		steps: { light: [600, 700], dark: [500, 600] },
	},
	warning: {
		families: ["amber", "orange", "yellow"],
		steps: { light: [500, 600], dark: [400, 500] },
	},
	success: {
		families: ["emerald", "teal", "green", "lime"],
		steps: { light: [600, 700], dark: [500, 600] },
	},
};

/** A semantic intent as picked for one recipe. */
type SemanticPick = { family: ChromaticFamily; steps: Record<Mode, Shade> };

/** `info` sits on the step `success` prefers, in each mode. */
const INFO_STEP: Record<Mode, Shade> = { light: 600, dark: 500 };

/** Alpha of `border` (the foreground over any fill) and of `ring` (the primary). */
const BORDER_ALPHA = 0.15;
const RING_ALPHA = { light: 0.2, dark: 0.25 };

type Fill = Shade | "white";

/**
 * One mode's surface ladder: the fill of `background`, `muted`, `surface` and
 * `surface-1`, and for each the text steps to try, in order, until one reaches
 * {@link TEXT_CONTRAST} on that fill.
 */
type Ladder = {
	fills: readonly [Fill, Shade, Shade, Shade];
	text: readonly [
		readonly Shade[],
		readonly Shade[],
		readonly Shade[],
		readonly Shade[],
	];
	foreground: Shade;
	input: Fill;
	inputHover: Shade;
};

const LIGHT_TEXT = [[900], [500, 600, 700], [900], [900]] as const;

/**
 * `lightColour.white` starts a step lighter than the grey ladder on a white page: a
 * colour's step is about as far from white as the next grey step (ΔE_OK from white,
 * `orange` 50/100/200: 0.03/0.06/0.12; `neutral` 100/200/300: 0.03/0.08/0.13), so the
 * same steps would weigh twice as much. `dark.coloured` is drawn in a colour's own ramp,
 * which is lighter than a grey's at every step (a colour's 950 is about a grey's 800),
 * so its text sits further up.
 */
const LADDERS: {
	light: Record<Recipe["page"], Ladder>;
	lightColour: Record<Recipe["page"], Ladder>;
	dark: Record<Recipe["dark"], Ladder>;
} = {
	light: {
		white: {
			fills: ["white", 100, 200, 300],
			text: LIGHT_TEXT,
			foreground: 900,
			input: "white",
			inputHover: 50,
		},
		tinted: {
			fills: [50, 100, 200, 300],
			text: LIGHT_TEXT,
			foreground: 900,
			input: "white",
			inputHover: 50,
		},
	},
	lightColour: {
		white: {
			fills: ["white", 50, 100, 200],
			text: LIGHT_TEXT,
			foreground: 900,
			input: "white",
			inputHover: 50,
		},
		tinted: {
			fills: [50, 100, 200, 300],
			text: LIGHT_TEXT,
			foreground: 900,
			input: "white",
			inputHover: 50,
		},
	},
	dark: {
		soft: {
			fills: [900, 800, 700, 600],
			text: [[50], [400, 300], [300, 200], [200, 100]],
			foreground: 50,
			input: 900,
			inputHover: 800,
		},
		deep: {
			fills: [950, 900, 800, 700],
			text: [[50], [500, 400, 300], [400, 300], [300, 200]],
			foreground: 50,
			input: 950,
			inputHover: 900,
		},
		coloured: {
			fills: [950, 900, 800, 700],
			text: [[50], [400, 300], [300, 200], [200, 100, 50]],
			foreground: 50,
			input: 950,
			inputHover: 900,
		},
	},
};

const PAIRED = ["background", "muted", "surface", "surface-1"] as const;

/** The label colour for a fill: white where it reaches {@link FILL_LABEL_CONTRAST}, else black. */
function labelOn(fill: string): string {
	return contrast(WHITE, fill) >= FILL_LABEL_CONTRAST ? WHITE : BLACK;
}

const filled = (fill: string): ColorPair => ({
	DEFAULT: fill,
	foreground: labelOn(fill),
});

/** One mode's surfaces: the ladder, the ramp its fills are steps of, and the text's ramp. */
type Surfaces = { ladder: Ladder; fills: Ramp; text: Ramp };

/**
 * Light mode's fills are the recipe's own family, a grey or a colour. Dark mode's are
 * the text grey, except on a `coloured` dark page. Text is the text grey throughout.
 */
function surfacesOf(mode: Mode, recipe: Recipe): Surfaces {
	const { neutral, page, dark } = settled(recipe);
	const text = ramp(textGrey(neutral));
	if (mode === "light") {
		const ladders = isNeutralFamily(neutral) ? LADDERS.light : LADDERS.lightColour;
		return { ladder: ladders[page], fills: ramp(neutral), text };
	}
	return {
		ladder: LADDERS.dark[dark],
		fills: dark === "coloured" ? ramp(neutral) : text,
		text,
	};
}

/** A ladder step as a colour. */
const fillOf = ({ fills }: Surfaces, step: Fill): string =>
	step === "white" ? WHITE : fills[step];

/**
 * The step a brand colour takes in dark mode. A grey flips to the other end of its
 * ramp (a dark button on a light page becomes a light button on a dark one). A colour
 * goes one step lighter from 600 down, then lighter still until it reaches
 * {@link DARK_FILL_CONTRAST} against the dark page.
 */
function darkShade(color: RecipeColor, page: string): Shade {
	if (isNeutralFamily(color.family)) return mirrored(color.shade);
	let shade = color.shade >= 600 ? lighter(color.shade) : color.shade;
	while (
		contrast(ramp(color.family)[shade], page) < DARK_FILL_CONTRAST &&
		shade !== SHADES[0]
	) {
		shade = lighter(shade);
	}
	return shade;
}

/** The two brand fills, as each mode paints them. */
function brandFills(recipe: Recipe): Record<Mode, Record<BrandRole, string>> {
	const darkSurfaces = surfacesOf("dark", recipe);
	const darkPage = fillOf(darkSurfaces, darkSurfaces.ladder.fills[0]);
	const fill = (role: BrandRole, mode: Mode): string => {
		const color = recipe[role];
		return ramp(color.family)[
			mode === "light" ? color.shade : darkShade(color, darkPage)
		];
	};
	return {
		light: { primary: fill("primary", "light"), accent: fill("accent", "light") },
		dark: { primary: fill("primary", "dark"), accent: fill("accent", "dark") },
	};
}

/**
 * Pick each semantic intent's colour: the first of its families that keeps
 * {@link MIN_SEMANTIC_DISTANCE} from both brand colours, in both modes, on its preferred
 * step or else its fallback step. Two things are measured and the smaller counts. The
 * families at the same step, because one hue reads as one colour whatever the shade (a
 * dark green brand and a mid green `success`). And the colours as painted, because a
 * step apart two families can meet (`orange-400` beside `amber-500`). When no family is
 * that far, the furthest one is used and reported.
 */
function pickSemantic(
	recipe: Recipe,
	brand: Record<Mode, Record<BrandRole, string>>,
): { picks: Record<SemanticIntent, SemanticPick>; findings: BrandFinding[] } {
	const findings: BrandFinding[] = [];

	/** How far one step of a family is from the nearer brand colour of a mode. */
	const measure = (family: ChromaticFamily, step: Shade, mode: Mode) => {
		let against: BrandRole = "primary";
		let distance = Number.POSITIVE_INFINITY;
		for (const role of BRAND_ROLES) {
			const d = Math.min(
				familyDistance(family, recipe[role].family, step),
				deltaE(ramp(family)[step], brand[mode][role]),
			);
			if (d < distance) {
				distance = d;
				against = role;
			}
		}
		return { step, against, distance };
	};

	/** One family for an intent: the step it takes in each mode, and its nearest brand colour. */
	const score = (intent: SemanticIntent, family: ChromaticFamily) => {
		const perMode = MODES.map((mode) => {
			const steps = SEMANTIC[intent].steps[mode].map((s) =>
				measure(family, s, mode),
			);
			return (
				steps.find((s) => s.distance >= MIN_SEMANTIC_DISTANCE) ??
				steps.reduce((x, y) => (y.distance > x.distance ? y : x))
			);
		});
		const nearest = perMode.reduce((x, y) => (y.distance < x.distance ? y : x));
		return {
			family,
			steps: { light: perMode[0].step, dark: perMode[1].step },
			against: nearest.against,
			distance: nearest.distance,
		};
	};

	const pick = (intent: SemanticIntent): SemanticPick => {
		let best: ReturnType<typeof score> | null = null;
		for (const family of SEMANTIC[intent].families) {
			const scored = score(intent, family);
			if (scored.distance >= MIN_SEMANTIC_DISTANCE) return scored;
			if (!best || scored.distance > best.distance) best = scored;
		}
		if (!best) throw new TypeError(`No candidate family for ${intent}`);
		findings.push({
			intent,
			family: best.family,
			against: best.against,
			distance: best.distance,
			message:
				`${intent} is ${best.family}, close to the ${best.against} ` +
				`(${recipe[best.against].family}). No ${intent} colour stands clearly ` +
				"apart from this brand.",
		});
		return best;
	};
	return {
		picks: {
			destructive: pick("destructive"),
			warning: pick("warning"),
			success: pick("success"),
		},
		findings,
	};
}

/** The parts of one mode that do not depend on `info`. */
function buildMode(
	mode: Mode,
	recipe: Recipe,
	brand: Record<BrandRole, string>,
	semantic: Record<SemanticIntent, SemanticPick>,
): { schema: TokenSchema; mutedText: string } {
	const surfaces = surfacesOf(mode, recipe);
	const { ladder, text } = surfaces;

	const paired = PAIRED.map((_, i): ColorPair => {
		const surface = fillOf(surfaces, ladder.fills[i]);
		const steps = ladder.text[i];
		const step =
			steps.find((s) => contrast(text[s], surface) >= TEXT_CONTRAST) ??
			steps[steps.length - 1];
		return { DEFAULT: surface, foreground: text[step] };
	});
	const foreground = text[ladder.foreground];
	const meaning = (intent: SemanticIntent): ColorPair =>
		filled(ramp(semantic[intent].family)[semantic[intent].steps[mode]]);

	const schema: TokenSchema = {
		colors: {
			intent: {
				primary: filled(brand.primary),
				accent: filled(brand.accent),
				destructive: meaning("destructive"),
				warning: meaning("warning"),
				success: meaning("success"),
			},
			role: {
				paired: {
					background: paired[0],
					muted: paired[1],
					surface: paired[2],
					"surface-1": paired[3],
				},
				single: {
					foreground,
					border: { DEFAULT: rgba(foreground, BORDER_ALPHA) },
					input: {
						DEFAULT: fillOf(surfaces, ladder.input),
						hover: surfaces.fills[ladder.inputHover],
					},
					ring: rgba(brand.primary, RING_ALPHA[mode]),
				},
			},
		},
	};
	return { schema, mutedText: paired[1].foreground };
}

/**
 * The ramp `info` is drawn in: the quieter one that, in both modes, keeps
 * {@link MIN_INFO_DISTANCE} from the theme's grey (`muted.foreground`) and from both
 * brand colours. The grey matters more than the brand, so when no ramp clears both, one
 * that clears the grey is used.
 */
function pickInfoRamp(
	modes: Record<Mode, { schema: TokenSchema; mutedText: string }>,
): Ramp {
	const clears = (candidate: Ramp, withBrand: boolean): boolean =>
		MODES.every((mode) => {
			const { schema, mutedText } = modes[mode];
			const info = candidate[INFO_STEP[mode]];
			const { primary, accent } = schema.colors.intent;
			const others = withBrand
				? [mutedText, primary.DEFAULT, accent.DEFAULT]
				: [mutedText];
			return others.every((other) => deltaE(info, other) >= MIN_INFO_DISTANCE);
		});
	const ramps: Ramp[] = [infoBlue08, infoBlue11];
	return (
		ramps.find((r) => clears(r, true)) ??
		ramps.find((r) => clears(r, false)) ??
		infoBlue11
	);
}

const INTENTS: readonly IntentName[] = [
	"primary",
	"accent",
	"destructive",
	"warning",
	"success",
	"info",
];

const LAYER_LABELS: Record<SurfaceLayer, string> = {
	background: "the page",
	muted: "the muted layer",
	surface: "the surface layer",
	"surface-1": "the surface-1 layer",
};

/**
 * Every intent fill closer than {@link MIN_SURFACE_DISTANCE} to a surface layer of its
 * mode, once per intent and mode, against the nearest layer. A grey ladder is far from
 * every colour; this happens on coloured surfaces of a neighbouring hue, and where a
 * brand colour is a step of the surfaces' own family.
 */
function surfaceFindings(theme: Record<Mode, TokenSchema>): SurfaceFinding[] {
	const findings: SurfaceFinding[] = [];
	for (const mode of MODES) {
		const { intent, role } = theme[mode].colors;
		for (const name of INTENTS) {
			const fill = intent[name]?.DEFAULT;
			if (!fill) continue;
			let nearest: { layer: SurfaceLayer; under: string; distance: number } | null =
				null;
			for (const layer of PAIRED) {
				const under = role.paired[layer]?.DEFAULT;
				if (!under) continue;
				const distance = deltaE(fill, under);
				if (distance < (nearest?.distance ?? MIN_SURFACE_DISTANCE)) {
					nearest = { layer, under, distance };
				}
			}
			if (!nearest) continue;
			findings.push({
				intent: name,
				against: "surface",
				mode,
				layer: nearest.layer,
				distance: nearest.distance,
				message:
					`In ${mode} mode ${name}${nameNote(fill)} is hard to see on ` +
					`${LAYER_LABELS[nearest.layer]}${nameNote(nearest.under)}.`,
			});
		}
	}
	return findings;
}

/**
 * Build the complete theme a recipe describes, light and dark, and report what could not
 * be kept apart: a semantic colour beside the brand, an intent fill on a surface.
 */
export function buildRecipeTheme(recipe: Recipe): BuiltRecipe {
	const brand = brandFills(recipe);
	const { picks, findings } = pickSemantic(recipe, brand);
	const modes = {
		light: buildMode("light", recipe, brand.light, picks),
		dark: buildMode("dark", recipe, brand.dark, picks),
	};
	const info = pickInfoRamp(modes);
	for (const mode of MODES) {
		modes[mode].schema.colors.intent.info = filled(info[INFO_STEP[mode]]);
	}
	const theme = { light: modes.light.schema, dark: modes.dark.schema };
	return { theme, findings: [...findings, ...surfaceFindings(theme)] };
}

// ── reading a recipe back ───────────────────────────────────────────────────

/** Opaque hex → the family and step that carry it (the greys first, as fills are greys). */
const NAMED = new Map<string, RecipeColor>();
for (const family of [...NEUTRAL_FAMILIES, ...CHROMATIC_FAMILIES]) {
	for (const shade of SHADES) {
		const hex = ramp(family)[shade].toLowerCase();
		if (!NAMED.has(hex)) NAMED.set(hex, { family, shade });
	}
}

function named(value: unknown): RecipeColor | null {
	if (typeof value !== "string") return null;
	const parsed = parseColor(value);
	if (!parsed || parsed.a < 1) return null;
	const hex = [parsed.r, parsed.g, parsed.b]
		.map((c) =>
			Math.round(c * 255)
				.toString(16)
				.padStart(2, "0"),
		)
		.join("");
	return NAMED.get(`#${hex}`) ?? null;
}

/** ` (red-600)` for a palette colour, nothing for any other value. */
function nameNote(value: string): string {
	const color = named(value);
	return color ? ` (${color.family}-${color.shade})` : "";
}

/**
 * The recipe a theme's own choices amount to, or `null` when they are not palette
 * colours (a custom hex, a hand-mixed surface ramp). Building the result does not give a
 * hand-written theme back: it carries decisions the rules do not make. It is the place to
 * start from when changing one of its choices.
 *
 * The palette carries two hexes under more than one name (`zinc-50` = `neutral-50` =
 * `mauve-50`, `stone-950` = `taupe-950`); a brand colour of that hex is read as the
 * first family in {@link NEUTRAL_FAMILIES} that has it.
 */
export function recipeFromTheme(theme: ThemeSchema): Recipe | null {
	const light = theme.light?.colors;
	const primary = named(light?.intent?.primary?.DEFAULT);
	const accent = named(light?.intent?.accent?.DEFAULT);
	const muted = named(light?.role?.paired?.muted?.DEFAULT);
	if (!primary || !accent || !muted) return null;
	const page = named(light?.role?.paired?.background?.DEFAULT);
	const darkPage = named(theme.dark?.colors?.role?.paired?.background?.DEFAULT);
	const colouredDark = !!darkPage && !isNeutralFamily(darkPage.family);
	return settled({
		primary,
		accent,
		neutral: muted.family,
		page: page ? "tinted" : "white",
		dark: colouredDark ? "coloured" : darkPage?.shade === 950 ? "deep" : "soft",
	});
}

// ── the recipe in a URL ─────────────────────────────────────────────────────

/** The query parameters a recipe is written as, in order. All five are always written. */
export function recipeToParams(recipe: Recipe): [string, string][] {
	return [
		["primary", `${recipe.primary.family}-${recipe.primary.shade}`],
		["accent", `${recipe.accent.family}-${recipe.accent.shade}`],
		["neutral", recipe.neutral],
		["page", recipe.page],
		["dark", recipe.dark],
	];
}

function parseRecipeColor(value: string | null): RecipeColor | null {
	const match = value?.match(/^([a-z]+)-(\d+)$/);
	if (!match) return null;
	const shade = Number(match[2]);
	return isRecipeFamily(match[1]) && isShade(shade)
		? { family: match[1], shade }
		: null;
}

/**
 * Read a recipe from query parameters. `primary` is required; a missing or unknown value
 * anywhere else reads as that choice's default, so a hand-shortened URL still opens.
 *
 * @param params - Anything with `URLSearchParams`' `get`
 * @returns The recipe, or `null` without a valid `primary`
 */
export function recipeFromParams(params: {
	get(key: string): string | null;
}): Recipe | null {
	const primary = parseRecipeColor(params.get("primary"));
	if (!primary) return null;
	const base = defaultRecipe(primary.family);
	const neutral = params.get("neutral") ?? "";
	const page = params.get("page");
	const dark = params.get("dark");
	return settled({
		primary,
		accent: parseRecipeColor(params.get("accent")) ?? base.accent,
		neutral: isRecipeFamily(neutral) ? neutral : base.neutral,
		page: page === "white" || page === "tinted" ? page : base.page,
		dark:
			dark === "soft" || dark === "deep" || dark === "coloured" ? dark : base.dark,
	});
}

/** A name to offer when saving: `blue-amber`, with the neutral appended when it was chosen. */
export function suggestRecipeName(recipe: Recipe): string {
	const base = `${recipe.primary.family}-${recipe.accent.family}`;
	return recipe.neutral === defaultNeutral(recipe.primary.family) ||
		recipe.neutral === recipe.primary.family ||
		recipe.neutral === recipe.accent.family
		? base
		: `${base}-${recipe.neutral}`;
}
