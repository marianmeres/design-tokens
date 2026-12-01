import { rgba } from "../color.ts";
import { colors } from "../colors.ts";
import type { ThemeSchema } from "../types.ts";
import { infoBlue08 } from "./_info.ts";

const light = {
	colors: {
		intent: {
			primary: {
				DEFAULT: colors.amber[600],
				foreground: colors.white,
			},
			accent: {
				DEFAULT: colors.olive[700],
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
					DEFAULT: colors.olive[50],
					foreground: colors.olive[900],
				},
				muted: {
					DEFAULT: colors.olive[100],
					foreground: colors.olive[600],
				},
				surface: {
					DEFAULT: colors.olive[200],
					foreground: colors.olive[900],
				},
				"surface-1": {
					DEFAULT: colors.olive[300],
					foreground: colors.olive[900],
				},
			},
			single: {
				foreground: colors.olive[900],
				border: {
					DEFAULT: rgba(colors.olive[900], 0.15),
				},
				input: {
					DEFAULT: colors.olive[50],
					hover: colors.olive[100],
				},
				ring: rgba(colors.amber[600], 0.2),
			},
		},
	},
};

const dark = {
	colors: {
		intent: {
			primary: {
				DEFAULT: colors.amber[600],
				foreground: colors.black,
			},
			accent: {
				DEFAULT: colors.olive[400],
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
					DEFAULT: colors.olive[900],
					foreground: colors.olive[50],
				},
				muted: {
					DEFAULT: colors.olive[800],
					foreground: colors.olive[400],
				},
				surface: {
					DEFAULT: colors.olive[700],
					foreground: colors.olive[300],
				},
				"surface-1": {
					DEFAULT: colors.olive[600],
					foreground: colors.olive[200],
				},
			},
			single: {
				foreground: colors.olive[50],
				border: {
					DEFAULT: rgba(colors.olive[50], 0.15),
				},
				input: {
					DEFAULT: colors.olive[900],
					hover: colors.olive[800],
				},
				ring: rgba(colors.amber[500], 0.25),
			},
		},
	},
};

const theme: ThemeSchema = { light, dark };

/** Amber primary / olive accent safari theme — golden warmth with earthy highlights. */
export default theme;
