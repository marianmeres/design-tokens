import { flipThemeSchema } from "../flip.ts";
import type { ThemeSchema } from "../types.ts";
import cyanViolet from "./cyan-violet.ts";

// Violet cyan: cyan-violet with the two brand roles swapped, derived from that theme so
// the pair cannot drift apart. The primary is the violet that sits on the far side of
// cyan from the page: deep violet-800 under white text on the light page, pale
// violet-300 under violet-950 text on the dark one. Cyan-600 is the accent in both
// modes. The focus ring is the primary's violet. Neutrals, destructive, warning and
// success are cyan-violet's own.

const theme: ThemeSchema = flipThemeSchema(cyanViolet);

/** Violet primary / cyan accent on gray base: cyan-violet with the brand roles swapped. */
export default theme;
