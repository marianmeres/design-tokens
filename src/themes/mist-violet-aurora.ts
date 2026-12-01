import { rgba } from "../color.ts";
import { colors } from "../colors.ts";
import type { ThemeSchema } from "../types.ts";
import { infoBlue08 } from "./_info.ts";

const light = {
	colors: {
		intent: {
			primary: {
				DEFAULT: colors.violet[600],
				foreground: colors.white,
			},
			accent: {
				DEFAULT: colors.cyan[500],
				foreground: colors.white,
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
				DEFAULT: infoBlue08[600],
				foreground: colors.white,
			},
		},
		role: {
			paired: {
				background: {
					DEFAULT: colors.mist[50],
					foreground: colors.mist[900],
				},
				muted: {
					DEFAULT: colors.mist[100],
					foreground: colors.mist[500],
				},
				surface: {
					DEFAULT: colors.mist[200],
					foreground: colors.mist[900],
				},
				"surface-1": {
					DEFAULT: colors.mist[300],
					foreground: colors.mist[900],
				},
			},
			single: {
				foreground: colors.mist[900],
				border: {
					DEFAULT: rgba(colors.mist[900], 0.15),
				},
				input: {
					DEFAULT: colors.white,
					hover: colors.mist[50],
				},
				ring: rgba(colors.violet[500], 0.2),
			},
		},
	},
};

const dark = {
	colors: {
		intent: {
			primary: {
				DEFAULT: colors.violet[500],
				foreground: colors.white,
			},
			accent: {
				DEFAULT: colors.cyan[500],
				foreground: colors.black,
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
					DEFAULT: colors.mist[950],
					foreground: colors.mist[50],
				},
				muted: {
					DEFAULT: colors.mist[900],
					foreground: colors.mist[500],
				},
				surface: {
					DEFAULT: colors.mist[800],
					foreground: colors.mist[400],
				},
				"surface-1": {
					DEFAULT: colors.mist[700],
					foreground: colors.mist[300],
				},
			},
			single: {
				foreground: colors.mist[50],
				border: {
					DEFAULT: rgba(colors.mist[50], 0.15),
				},
				input: {
					DEFAULT: colors.mist[950],
					hover: colors.mist[900],
				},
				ring: rgba(colors.violet[400], 0.25),
			},
		},
	},
};

const theme: ThemeSchema = { light, dark };

/** Violet primary / cyan accent on mist base — aurora borealis inspired. */
export default theme;
