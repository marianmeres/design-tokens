import { rgba } from "../color.ts";
import { colors } from "../colors.ts";
import type { ThemeSchema } from "../types.ts";
import { infoBlue08 } from "./_info.ts";

const light = {
	colors: {
		intent: {
			primary: {
				DEFAULT: colors.lime[600],
				foreground: colors.black,
			},
			accent: {
				DEFAULT: colors.fuchsia[500],
				foreground: colors.white,
			},
			destructive: {
				DEFAULT: colors.red[600],
				foreground: colors.white,
			},
			warning: {
				DEFAULT: colors.yellow[500],
				foreground: colors.black,
			},
			success: {
				DEFAULT: colors.lime[600],
				foreground: colors.black,
			},
			info: {
				DEFAULT: infoBlue08[600],
				foreground: colors.white,
			},
		},
		role: {
			paired: {
				background: {
					DEFAULT: colors.zinc[100],
					foreground: colors.zinc[900],
				},
				muted: {
					DEFAULT: colors.zinc[200],
					foreground: colors.zinc[700],
				},
				surface: {
					DEFAULT: colors.zinc[300],
					foreground: colors.zinc[900],
				},
				"surface-1": {
					DEFAULT: colors.zinc[400],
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
					hover: colors.zinc[100],
				},
				ring: rgba(colors.lime[500], 0.25),
			},
		},
	},
};

const dark = {
	colors: {
		intent: {
			primary: {
				DEFAULT: colors.lime[400],
				foreground: colors.black,
			},
			accent: {
				DEFAULT: colors.fuchsia[500],
				foreground: colors.white,
			},
			destructive: {
				DEFAULT: colors.red[500],
				foreground: colors.white,
			},
			warning: {
				DEFAULT: colors.yellow[400],
				foreground: colors.black,
			},
			success: {
				DEFAULT: colors.lime[400],
				foreground: colors.black,
			},
			info: {
				DEFAULT: infoBlue08[400],
				foreground: colors.black,
			},
		},
		role: {
			paired: {
				background: {
					DEFAULT: colors.zinc[950],
					foreground: colors.neutral[50],
				},
				muted: {
					DEFAULT: colors.zinc[900],
					foreground: colors.zinc[300],
				},
				surface: {
					DEFAULT: colors.zinc[800],
					foreground: colors.zinc[200],
				},
				"surface-1": {
					DEFAULT: colors.zinc[700],
					foreground: colors.zinc[100],
				},
			},
			single: {
				foreground: colors.neutral[50],
				border: {
					DEFAULT: rgba(colors.neutral[50], 0.15),
				},
				input: {
					DEFAULT: colors.zinc[950],
					hover: colors.zinc[900],
				},
				ring: rgba(colors.lime[400], 0.3),
			},
		},
	},
};

const theme: ThemeSchema = { light, dark };

/** Lime primary / fuchsia accent neon theme. */
export default theme;
