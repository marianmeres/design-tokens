import { rgba } from "../color.ts";
import { colors } from "../colors.ts";
import type { ThemeSchema } from "../types.ts";

const theme: ThemeSchema = {
	light: {
		colors: {
			intent: {
				primary: { DEFAULT: colors.mauve[800], foreground: colors.white },
				accent: { DEFAULT: colors.mauve[500], foreground: colors.white },
				destructive: { DEFAULT: colors.mauve[500], foreground: colors.white },
				warning: { DEFAULT: colors.mauve[400], foreground: colors.black },
				success: { DEFAULT: colors.mauve[500], foreground: colors.white },
				info: { DEFAULT: colors.mauve[500], foreground: colors.white },
			},
			role: {
				paired: {
					background: {
						DEFAULT: colors.mauve[50],
						foreground: colors.mauve[900],
					},
					muted: { DEFAULT: colors.mauve[100], foreground: colors.mauve[600] },
					surface: {
						DEFAULT: colors.mauve[200],
						foreground: colors.mauve[900],
					},
					"surface-1": {
						DEFAULT: colors.mauve[300],
						foreground: colors.mauve[900],
					},
				},
				single: {
					foreground: colors.mauve[900],
					border: { DEFAULT: rgba(colors.mauve[900], 0.15) },
					input: { DEFAULT: colors.mauve[50], hover: colors.mauve[100] },
					ring: rgba(colors.mauve[800], 0.2),
				},
			},
		},
	},
	dark: {
		colors: {
			intent: {
				primary: { DEFAULT: colors.mauve[200], foreground: colors.black },
				accent: { DEFAULT: colors.mauve[500], foreground: colors.white },
				destructive: { DEFAULT: colors.mauve[500], foreground: colors.white },
				warning: { DEFAULT: colors.mauve[400], foreground: colors.black },
				success: { DEFAULT: colors.mauve[500], foreground: colors.white },
				info: { DEFAULT: colors.mauve[500], foreground: colors.white },
			},
			role: {
				paired: {
					background: {
						DEFAULT: colors.mauve[900],
						foreground: colors.mauve[50],
					},
					muted: { DEFAULT: colors.mauve[800], foreground: colors.mauve[300] },
					surface: {
						DEFAULT: colors.mauve[700],
						foreground: colors.mauve[200],
					},
					"surface-1": {
						DEFAULT: colors.mauve[600],
						foreground: colors.mauve[100],
					},
				},
				single: {
					foreground: colors.mauve[50],
					border: { DEFAULT: rgba(colors.mauve[50], 0.15) },
					input: { DEFAULT: colors.mauve[900], hover: colors.mauve[800] },
					ring: rgba(colors.mauve[200], 0.25),
				},
			},
		},
	},
};

/** Cool purple-grey mauve monochrome theme. */
export default theme;
