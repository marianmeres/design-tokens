import { rgba } from "../color.ts";
import { colors } from "../colors.ts";
import type { ThemeSchema } from "../types.ts";
import { infoBlue08 } from "./_info.ts";

const light = {
	colors: {
		intent: {
			primary: {
				DEFAULT: colors.lime[600],
				foreground: colors.white,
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
					DEFAULT: colors.mauve[100],
					foreground: colors.mauve[900],
				},
				muted: {
					DEFAULT: colors.mauve[200],
					foreground: colors.mauve[700],
				},
				surface: {
					DEFAULT: colors.mauve[300],
					foreground: colors.mauve[900],
				},
				"surface-1": {
					DEFAULT: colors.mauve[400],
					foreground: colors.mauve[900],
				},
			},
			single: {
				foreground: colors.mauve[900],
				border: {
					DEFAULT: rgba(colors.mauve[900], 0.15),
				},
				input: {
					DEFAULT: colors.white,
					hover: colors.mauve[100],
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
					DEFAULT: colors.mauve[950],
					foreground: colors.mauve[50],
				},
				muted: {
					DEFAULT: colors.mauve[900],
					foreground: colors.mauve[300],
				},
				surface: {
					DEFAULT: colors.mauve[800],
					foreground: colors.mauve[200],
				},
				"surface-1": {
					DEFAULT: colors.mauve[700],
					foreground: colors.mauve[100],
				},
			},
			single: {
				foreground: colors.mauve[50],
				border: {
					DEFAULT: rgba(colors.mauve[50], 0.15),
				},
				input: {
					DEFAULT: colors.mauve[950],
					hover: colors.mauve[900],
				},
				ring: rgba(colors.lime[400], 0.3),
			},
		},
	},
};

const theme: ThemeSchema = { light, dark };

/** Lime primary / fuchsia accent on mauve base — electric contrast on muted purple. */
export default theme;
