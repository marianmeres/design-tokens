import { rgba } from "../color.ts";
import { colors } from "../colors.ts";
import type { ThemeSchema } from "../types.ts";
import { infoBlue08 } from "./_info.ts";

const light = {
	colors: {
		intent: {
			primary: {
				DEFAULT: colors.emerald[700],
				foreground: colors.white,
			},
			accent: {
				DEFAULT: colors.amber[600],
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
					DEFAULT: colors.amber[50],
					foreground: colors.stone[900],
				},
				// Muted text is the theme's own grey, like its page text. An amber dark enough
				// to read on these fills (amber-700, 4.5:1 here) is a saturated colour close
				// to the accent, not a muted one.
				muted: {
					DEFAULT: colors.amber[100],
					foreground: colors.stone[600],
				},
				surface: {
					DEFAULT: colors.amber[200],
					foreground: colors.amber[900],
				},
				"surface-1": {
					DEFAULT: colors.amber[300],
					foreground: colors.amber[900],
				},
			},
			single: {
				foreground: colors.stone[900],
				border: {
					DEFAULT: rgba(colors.stone[900], 0.15),
				},
				input: {
					DEFAULT: colors.amber[50],
					hover: colors.stone[100],
				},
				ring: rgba(colors.emerald[700], 0.2),
			},
		},
	},
};

const dark = {
	colors: {
		intent: {
			primary: {
				DEFAULT: colors.emerald[600],
				foreground: colors.white,
			},
			accent: {
				DEFAULT: colors.amber[500],
				foreground: colors.black,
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
					DEFAULT: colors.stone[900],
					foreground: colors.stone[50],
				},
				muted: {
					DEFAULT: colors.stone[800],
					foreground: colors.stone[300],
				},
				surface: {
					DEFAULT: colors.stone[700],
					foreground: colors.stone[200],
				},
				"surface-1": {
					DEFAULT: colors.stone[600],
					foreground: colors.stone[100],
				},
			},
			single: {
				foreground: colors.stone[50],
				border: {
					DEFAULT: rgba(colors.stone[50], 0.15),
				},
				input: {
					DEFAULT: colors.stone[900],
					hover: colors.stone[800],
				},
				ring: rgba(colors.emerald[500], 0.25),
			},
		},
	},
};

const theme: ThemeSchema = { light, dark };

/** Emerald primary / amber accent forest theme. */
export default theme;
