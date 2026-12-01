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
				DEFAULT: colors.lime[500],
				foreground: colors.black,
			},
			destructive: {
				DEFAULT: colors.rose[600],
				foreground: colors.white,
			},
			warning: {
				DEFAULT: colors.lime[500],
				foreground: colors.black,
			},
			success: {
				DEFAULT: colors.lime[600],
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
					foreground: colors.neutral[900],
				},
				muted: {
					DEFAULT: colors.neutral[100],
					foreground: colors.neutral[600],
				},
				surface: {
					DEFAULT: colors.neutral[200],
					foreground: colors.neutral[900],
				},
				"surface-1": {
					DEFAULT: colors.neutral[300],
					foreground: colors.neutral[900],
				},
			},
			single: {
				foreground: colors.neutral[900],
				border: {
					DEFAULT: rgba(colors.neutral[900], 0.15),
				},
				input: {
					DEFAULT: colors.white,
					hover: colors.neutral[50],
				},
				ring: rgba(colors.violet[600], 0.2),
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
				DEFAULT: colors.lime[400],
				foreground: colors.black,
			},
			destructive: {
				DEFAULT: colors.rose[500],
				foreground: colors.white,
			},
			warning: {
				DEFAULT: colors.lime[400],
				foreground: colors.black,
			},
			success: {
				DEFAULT: colors.lime[500],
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
					DEFAULT: colors.neutral[900],
					foreground: colors.neutral[50],
				},
				muted: {
					DEFAULT: colors.neutral[800],
					foreground: colors.neutral[400],
				},
				surface: {
					DEFAULT: colors.neutral[700],
					foreground: colors.neutral[300],
				},
				"surface-1": {
					DEFAULT: colors.neutral[600],
					foreground: colors.neutral[200],
				},
			},
			single: {
				foreground: colors.neutral[50],
				border: {
					DEFAULT: rgba(colors.neutral[50], 0.15),
				},
				input: {
					DEFAULT: colors.neutral[900],
					hover: colors.neutral[800],
				},
				ring: rgba(colors.violet[400], 0.25),
			},
		},
	},
};

const theme: ThemeSchema = { light, dark };

/** Violet primary / lime accent theme. */
export default theme;
