import { rgba } from "../color.ts";
import { colors } from "../colors.ts";
import type { ThemeSchema } from "../types.ts";
import { infoBlue08 } from "./_info.ts";

const theme: ThemeSchema = {
	light: {
		colors: {
			intent: {
				primary: { DEFAULT: colors.zinc[800], foreground: colors.white }, // zinc-800, white
				accent: { DEFAULT: colors.zinc[500], foreground: colors.white }, // zinc-500, white
				destructive: { DEFAULT: colors.rose[600], foreground: colors.white }, // rose-600, white
				warning: { DEFAULT: colors.amber[500], foreground: colors.black }, // amber-500, black
				success: { DEFAULT: colors.emerald[600], foreground: colors.white }, // emerald-600, white
				info: { DEFAULT: infoBlue08[600], foreground: colors.white }, // infoBlue08-600, white
			},
			role: {
				paired: {
					background: {
						DEFAULT: colors.zinc[50],
						foreground: colors.zinc[900],
					}, // zinc-50, zinc-900
					muted: { DEFAULT: colors.zinc[100], foreground: colors.zinc[600] }, // zinc-100, zinc-600
					surface: { DEFAULT: colors.zinc[200], foreground: colors.zinc[900] }, // zinc-200, zinc-900
					"surface-1": {
						DEFAULT: colors.zinc[300],
						foreground: colors.zinc[900],
					}, // zinc-300, zinc-900
				},
				single: {
					foreground: colors.zinc[900], // zinc-900
					border: { DEFAULT: rgba(colors.zinc[900], 0.15) },
					input: { DEFAULT: colors.zinc[50], hover: colors.zinc[100] }, // zinc-50, zinc-100
					ring: rgba(colors.zinc[800], 0.2), // zinc-800
				},
			},
		},
	},
	dark: {
		colors: {
			intent: {
				primary: { DEFAULT: colors.zinc[200], foreground: colors.black }, // zinc-200, black
				accent: { DEFAULT: colors.zinc[500], foreground: colors.white }, // zinc-500, white
				destructive: { DEFAULT: colors.rose[500], foreground: colors.white }, // rose-500, white
				warning: { DEFAULT: colors.amber[400], foreground: colors.black }, // amber-400, black
				success: { DEFAULT: colors.emerald[500], foreground: colors.white }, // emerald-500, white
				info: { DEFAULT: infoBlue08[500], foreground: colors.white }, // infoBlue08-500, white
			},
			role: {
				paired: {
					background: {
						DEFAULT: colors.zinc[900],
						foreground: colors.zinc[50],
					}, // zinc-900, zinc-50
					muted: { DEFAULT: colors.zinc[800], foreground: colors.zinc[300] }, // zinc-800, zinc-300
					surface: { DEFAULT: colors.zinc[700], foreground: colors.zinc[200] }, // zinc-700, zinc-200
					"surface-1": {
						DEFAULT: colors.zinc[600],
						foreground: colors.zinc[100],
					}, // zinc-600, zinc-100
				},
				single: {
					foreground: colors.zinc[50], // zinc-50
					border: { DEFAULT: rgba(colors.zinc[50], 0.15) },
					input: { DEFAULT: colors.zinc[900], hover: colors.zinc[800] }, // zinc-900, zinc-800
					ring: rgba(colors.zinc[200], 0.25), // zinc-200
				},
			},
		},
	},
};

/** Neutral zinc monochrome theme. */
export default theme;
