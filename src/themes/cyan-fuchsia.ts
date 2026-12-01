import { rgba } from "../color.ts";
import { colors } from "../colors.ts";
import type { ThemeSchema } from "../types.ts";
import { infoBlue08 } from "./_info.ts";

// Cyan fuchsia: the print pair of cyan and magenta, with the magenta moved off the
// primary's lightness so the two differ by more than hue. The accent sits on the far
// side of the primary from the page: plum fuchsia-800 on the light page, orchid
// fuchsia-300 on the dark one. Destructive is red, not rose, to keep its distance from
// the accent. Success is emerald, not teal: teal sits too close to the cyan primary. The
// zinc neutrals are close to pure gray with a faint violet cast.

const light = {
	colors: {
		intent: {
			primary: {
				DEFAULT: colors.cyan[600],
				foreground: colors.white,
			},
			accent: {
				DEFAULT: colors.fuchsia[800],
				foreground: colors.white,
			},
			destructive: {
				DEFAULT: colors.red[600],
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
				DEFAULT: infoBlue08[600],
				foreground: colors.white,
			},
		},
		role: {
			paired: {
				background: {
					DEFAULT: colors.white,
					foreground: colors.zinc[900],
				},
				muted: {
					DEFAULT: colors.zinc[100],
					foreground: colors.zinc[600],
				},
				surface: {
					DEFAULT: colors.zinc[200],
					foreground: colors.zinc[900],
				},
				"surface-1": {
					DEFAULT: colors.zinc[300],
					foreground: colors.zinc[900],
				},
			},
			single: {
				foreground: colors.zinc[900],
				border: {
					DEFAULT: rgba(colors.zinc[900], 0.15),
				},
				input: {
					DEFAULT: colors.white,
					hover: colors.zinc[50],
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
				DEFAULT: colors.fuchsia[300],
				foreground: colors.fuchsia[950],
			},
			destructive: {
				DEFAULT: colors.red[500],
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
					DEFAULT: colors.zinc[900],
					foreground: colors.zinc[50],
				},
				muted: {
					DEFAULT: colors.zinc[800],
					foreground: colors.zinc[400],
				},
				surface: {
					DEFAULT: colors.zinc[700],
					foreground: colors.zinc[300],
				},
				"surface-1": {
					DEFAULT: colors.zinc[600],
					foreground: colors.zinc[200],
				},
			},
			single: {
				foreground: colors.zinc[50],
				border: {
					DEFAULT: rgba(colors.zinc[50], 0.15),
				},
				input: {
					DEFAULT: colors.zinc[900],
					hover: colors.zinc[800],
				},
				ring: rgba(colors.cyan[400], 0.25),
			},
		},
	},
};

const theme: ThemeSchema = { light, dark };

/** Cyan primary / fuchsia accent on zinc base: cyan and a deepened magenta. */
export default theme;
