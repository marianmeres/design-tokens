import { rgba } from "../color.ts";
import { colors } from "../colors.ts";
import type { ThemeSchema } from "../types.ts";
import { infoBlue11 } from "./_info.ts";

// Cyan ink: a neutral accent like cyan-slate's, moved to the end of the slate ramp so it
// contrasts with the primary by lightness alone and adds no second hue. It inverts with
// the mode: blue-black slate-900 on the light page, pale slate-200 on the dark one
// (slate-100 outweighs the primary there). The accent states are explicit because the
// derived ones step toward black in light mode and toward white in dark mode, which is
// next to invisible on a fill that is already almost there. They step back toward the
// mid-tones instead. Success is emerald, not teal: teal sits too close to the cyan
// primary.

const light = {
	colors: {
		intent: {
			primary: {
				DEFAULT: colors.cyan[600],
				foreground: colors.white,
			},
			accent: {
				DEFAULT: colors.slate[900],
				foreground: colors.white,
				hover: colors.slate[800],
				active: colors.slate[700],
			},
			destructive: {
				DEFAULT: colors.rose[600],
				foreground: colors.white,
			},
			warning: {
				DEFAULT: colors.amber[500],
				foreground: colors.black,
			},
			success: {
				DEFAULT: colors.emerald[600],
				foreground: colors.white,
			},
			info: {
				DEFAULT: infoBlue11[600],
				foreground: colors.white,
			},
		},
		role: {
			paired: {
				background: {
					DEFAULT: colors.white,
					foreground: colors.slate[900],
				},
				muted: {
					DEFAULT: colors.slate[100],
					foreground: colors.slate[600],
				},
				surface: {
					DEFAULT: colors.slate[200],
					foreground: colors.slate[900],
				},
				"surface-1": {
					DEFAULT: colors.slate[300],
					foreground: colors.slate[900],
				},
			},
			single: {
				foreground: colors.slate[900],
				border: {
					DEFAULT: rgba(colors.slate[900], 0.15),
				},
				input: {
					DEFAULT: colors.white,
					hover: colors.slate[50],
				},
				ring: rgba(colors.cyan[600], 0.2),
			},
		},
	},
};

const dark = {
	colors: {
		intent: {
			primary: {
				DEFAULT: colors.cyan[600],
				foreground: colors.white,
			},
			accent: {
				DEFAULT: colors.slate[200],
				foreground: colors.slate[900],
				hover: colors.slate[300],
				active: colors.slate[400],
			},
			destructive: {
				DEFAULT: colors.rose[500],
				foreground: colors.white,
			},
			warning: {
				DEFAULT: colors.amber[400],
				foreground: colors.black,
			},
			success: {
				DEFAULT: colors.emerald[500],
				foreground: colors.black,
			},
			info: {
				DEFAULT: infoBlue11[500],
				foreground: colors.white,
			},
		},
		role: {
			paired: {
				background: {
					DEFAULT: colors.slate[900],
					foreground: colors.slate[50],
				},
				muted: {
					DEFAULT: colors.slate[800],
					foreground: colors.slate[300],
				},
				surface: {
					DEFAULT: colors.slate[700],
					foreground: colors.slate[200],
				},
				"surface-1": {
					DEFAULT: colors.slate[600],
					foreground: colors.slate[100],
				},
			},
			single: {
				foreground: colors.slate[50],
				border: {
					DEFAULT: rgba(colors.slate[50], 0.15),
				},
				input: {
					DEFAULT: colors.slate[900],
					hover: colors.slate[800],
				},
				ring: rgba(colors.cyan[400], 0.25),
			},
		},
	},
};

const theme: ThemeSchema = { light, dark };

/** Cyan primary / ink (slate-900) accent on slate base: one hue, contrast by lightness. */
export default theme;
