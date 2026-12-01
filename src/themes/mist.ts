import { rgba } from "../color.ts";
import { colors } from "../colors.ts";
import type { ThemeSchema } from "../types.ts";

const theme: ThemeSchema = {
	light: {
		colors: {
			intent: {
				primary: { DEFAULT: colors.mist[800], foreground: colors.white },
				accent: { DEFAULT: colors.mist[500], foreground: colors.white },
				destructive: { DEFAULT: colors.mist[500], foreground: colors.white },
				warning: { DEFAULT: colors.mist[400], foreground: colors.black },
				success: { DEFAULT: colors.mist[500], foreground: colors.white },
				info: { DEFAULT: colors.mist[500], foreground: colors.white },
			},
			role: {
				paired: {
					background: {
						DEFAULT: colors.mist[50],
						foreground: colors.mist[900],
					},
					muted: { DEFAULT: colors.mist[100], foreground: colors.mist[600] },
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
					border: { DEFAULT: rgba(colors.mist[900], 0.15) },
					input: { DEFAULT: colors.mist[50], hover: colors.mist[100] },
					ring: rgba(colors.mist[800], 0.2),
				},
			},
		},
	},
	dark: {
		colors: {
			intent: {
				primary: { DEFAULT: colors.mist[200], foreground: colors.black },
				accent: { DEFAULT: colors.mist[500], foreground: colors.white },
				destructive: { DEFAULT: colors.mist[500], foreground: colors.white },
				warning: { DEFAULT: colors.mist[400], foreground: colors.black },
				success: { DEFAULT: colors.mist[500], foreground: colors.white },
				info: { DEFAULT: colors.mist[500], foreground: colors.white },
			},
			role: {
				paired: {
					background: {
						DEFAULT: colors.mist[900],
						foreground: colors.mist[50],
					},
					muted: { DEFAULT: colors.mist[800], foreground: colors.mist[300] },
					surface: {
						DEFAULT: colors.mist[700],
						foreground: colors.mist[200],
					},
					"surface-1": {
						DEFAULT: colors.mist[600],
						foreground: colors.mist[100],
					},
				},
				single: {
					foreground: colors.mist[50],
					border: { DEFAULT: rgba(colors.mist[50], 0.15) },
					input: { DEFAULT: colors.mist[900], hover: colors.mist[800] },
					ring: rgba(colors.mist[200], 0.25),
				},
			},
		},
	},
};

/** Cool blue-grey mist monochrome theme. */
export default theme;
