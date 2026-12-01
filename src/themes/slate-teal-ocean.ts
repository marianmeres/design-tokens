import { rgba } from "../color.ts";
import { colors } from "../colors.ts";
import type { ThemeSchema } from "../types.ts";
import { infoBlue11 } from "./_info.ts";

const light = {
	colors: {
		intent: {
			primary: {
				DEFAULT: colors.slate[700],
				foreground: colors.white,
			},
			accent: {
				DEFAULT: colors.teal[500],
				foreground: colors.black,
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
				DEFAULT: colors.teal[600],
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
					DEFAULT: colors.slate[50],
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
				ring: rgba(colors.teal[500], 0.2),
			},
		},
	},
};

const dark = {
	colors: {
		intent: {
			primary: {
				DEFAULT: colors.slate[400],
				foreground: colors.slate[950],
			},
			accent: {
				DEFAULT: colors.teal[600],
				foreground: colors.white,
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
				DEFAULT: colors.teal[500],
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
					DEFAULT: colors.slate[950],
					foreground: colors.slate[50],
				},
				muted: {
					DEFAULT: colors.slate[900],
					foreground: colors.slate[300],
				},
				surface: {
					DEFAULT: colors.slate[800],
					foreground: colors.slate[200],
				},
				"surface-1": {
					DEFAULT: colors.slate[700],
					foreground: colors.slate[100],
				},
			},
			single: {
				foreground: colors.slate[50],
				border: {
					DEFAULT: rgba(colors.slate[50], 0.15),
				},
				input: {
					DEFAULT: colors.slate[950],
					hover: colors.slate[900],
				},
				ring: rgba(colors.teal[400], 0.25),
			},
		},
	},
};

const theme: ThemeSchema = { light, dark };

/** Slate primary / teal accent ocean theme. */
export default theme;
