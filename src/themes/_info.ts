/**
 * The blues the bundled themes draw `info` in (AGENTS.md, convention 16). Internal to
 * the themes: not part of `colors`, which stays the Tailwind palette.
 *
 * They exist because that palette has no quiet blue. Its neutrals stop at an OKLCH chroma
 * of about 0.04 (`slate`) and its blues start at full saturation (`blue-600` is 0.215, the
 * same as `red-600`), so an `info` drawn from it is either a grey or as loud as
 * `destructive`.
 *
 * Each ramp is Tailwind `blue` step for step, at the same lightness and hue, with the
 * chroma capped. A step whose `blue` is already under the cap is that `blue` unchanged.
 *
 * @module
 */

/** `blue` with chroma capped at 0.08: a near-grey blue, the default `info`. */
export const infoBlue08 = {
	50: "#eff6ff",
	100: "#dbeafe",
	200: "#bfdbfe",
	300: "#9bc5f3",
	400: "#80a5d4",
	500: "#6b88b8",
	600: "#57709f",
	700: "#495f8e",
	800: "#394d7a",
	900: "#2d406d",
	950: "#182650",
} as const;

/**
 * `blue` with chroma capped at 0.11: one notch bluer, for a theme whose own grey is
 * already blue (`slate`), where the 0.08 ramp would read as that grey.
 */
export const infoBlue11 = {
	50: "#eff6ff",
	100: "#dbeafe",
	200: "#bfdbfe",
	300: "#93c5fd",
	400: "#72a6e6",
	500: "#5f87c9",
	600: "#4d6fb0",
	700: "#405d9e",
	800: "#314a8a",
	900: "#253e7c",
	950: "#172554",
} as const;
