import { rgba } from "../color.ts";
import { colors } from "../colors.ts";
import type { ThemeSchema } from "../types.ts";
import { infoBlue08 } from "./_info.ts";

// Cyan amber: the accent is the warm split-complement of cyan, and it is light where the
// primary is mid-toned, so the two differ in hue and in lightness at once. Amber only
// reads as amber while it is light, so both modes use amber-400 under a dark label.
// Warning moves to orange so it does not repeat the accent. Success is emerald, not teal:
// teal sits too close to the cyan primary to tell a state from an action. The mist
// neutrals carry cyan's own hue, which leaves amber as the only warm note.

const light = {
	colors: {
		intent: {
			primary: {
				DEFAULT: colors.cyan[600],
				foreground: colors.white,
			},
			accent: {
				DEFAULT: colors.amber[400],
				foreground: colors.amber[950],
			},
			destructive: {
				DEFAULT: colors.rose[600],
				foreground: colors.white,
			},
			warning: {
				DEFAULT: colors.orange[500],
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
					DEFAULT: colors.white,
					foreground: colors.mist[900],
				},
				muted: {
					DEFAULT: colors.mist[100],
					foreground: colors.mist[600],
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
				ring: rgba(colors.cyan[600], 0.2),
			},
		},
	},
};

const dark = {
	colors: {
		intent: {
			primary: {
				DEFAULT: colors.cyan[600],
				foreground: colors.white,
			},
			accent: {
				DEFAULT: colors.amber[400],
				foreground: colors.amber[950],
			},
			destructive: {
				DEFAULT: colors.rose[500],
				foreground: colors.white,
			},
			warning: {
				DEFAULT: colors.orange[500],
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
					DEFAULT: colors.mist[900],
					foreground: colors.mist[50],
				},
				muted: {
					DEFAULT: colors.mist[800],
					foreground: colors.mist[300],
				},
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
				border: {
					DEFAULT: rgba(colors.mist[50], 0.15),
				},
				input: {
					DEFAULT: colors.mist[900],
					hover: colors.mist[800],
				},
				ring: rgba(colors.cyan[400], 0.25),
			},
		},
	},
};

const theme: ThemeSchema = { light, dark };

/** Cyan primary / amber accent on mist base: a warm accent on cyan-tinted neutrals. */
export default theme;
