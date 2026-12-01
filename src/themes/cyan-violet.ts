import { rgba } from "../color.ts";
import { colors } from "../colors.ts";
import type { ThemeSchema } from "../types.ts";
import { infoBlue08 } from "./_info.ts";

// Cyan violet: a cool neighbour of cyan as the accent, set apart by depth instead of by
// temperature. The accent sits on the far side of the primary from the page: deep
// violet-800 on the light page, pale violet-300 on the dark one. A mid violet would
// match cyan-600 in lightness and leave only the hue to tell them apart. Success is
// emerald, not teal: teal sits too close to the cyan primary. The gray neutrals lean
// blue, between the two brand hues.

const light = {
	colors: {
		intent: {
			primary: {
				DEFAULT: colors.cyan[600],
				foreground: colors.white,
			},
			accent: {
				DEFAULT: colors.violet[800],
				foreground: colors.white,
			},
			destructive: {
				DEFAULT: colors.rose[600],
				foreground: colors.white,
			},
			warning: {
				DEFAULT: colors.amber[500],
				foreground: colors.white,
			},
			success: {
				DEFAULT: colors.emerald[600],
				foreground: colors.white,
			},
			info: {
				DEFAULT: infoBlue08[600],
				foreground: colors.white,
			},
		},
		role: {
			paired: {
				background: {
					DEFAULT: colors.white,
					foreground: colors.gray[900],
				},
				muted: {
					DEFAULT: colors.gray[100],
					foreground: colors.gray[500],
				},
				surface: {
					DEFAULT: colors.gray[200],
					foreground: colors.gray[900],
				},
				"surface-1": {
					DEFAULT: colors.gray[300],
					foreground: colors.gray[900],
				},
			},
			single: {
				foreground: colors.gray[900],
				border: {
					DEFAULT: rgba(colors.gray[900], 0.15),
				},
				input: {
					DEFAULT: colors.white,
					hover: colors.gray[50],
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
				DEFAULT: colors.violet[300],
				foreground: colors.violet[950],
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
				DEFAULT: infoBlue08[500],
				foreground: colors.white,
			},
		},
		role: {
			paired: {
				background: {
					DEFAULT: colors.gray[900],
					foreground: colors.gray[50],
				},
				muted: {
					DEFAULT: colors.gray[800],
					foreground: colors.gray[400],
				},
				surface: {
					DEFAULT: colors.gray[700],
					foreground: colors.gray[300],
				},
				"surface-1": {
					DEFAULT: colors.gray[600],
					foreground: colors.gray[200],
				},
			},
			single: {
				foreground: colors.gray[50],
				border: {
					DEFAULT: rgba(colors.gray[50], 0.15),
				},
				input: {
					DEFAULT: colors.gray[900],
					hover: colors.gray[800],
				},
				ring: rgba(colors.cyan[400], 0.25),
			},
		},
	},
};

const theme: ThemeSchema = { light, dark };

/** Cyan primary / violet accent on gray base: two cool hues set apart by depth. */
export default theme;
