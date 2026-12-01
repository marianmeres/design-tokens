# @marianmeres/design-tokens

[![NPM](https://img.shields.io/npm/v/@marianmeres/design-tokens)](https://www.npmjs.com/package/@marianmeres/design-tokens)
[![JSR](https://jsr.io/badges/@marianmeres/design-tokens)](https://jsr.io/@marianmeres/design-tokens)
[![License](https://img.shields.io/github/license/marianmeres/design-tokens)](LICENSE)

A standalone CSS custom property generator for design token systems. Takes a structured
color token schema and produces CSS variables for light and dark modes, with automatic
hover/active state derivation using `color-mix()`. Ships an optional Bootstrap Reboot
bridge that maps tokens to `--bs-*` variables. Same mental model as
[@marianmeres/stuic](https://github.com/marianmeres/stuic)'s token system, but
framework-agnostic — no Tailwind dependency.

## Browser support

Generated themes work everywhere. Derived tokens use `color-mix()`, which needs
**Chrome/Edge 111+, Safari 16.2+, Firefox 113+** (all early-to-mid 2023) — so
`generateThemeCss` also emits a precomputed fallback for older engines by default. See
[Legacy browsers](#legacy-browsers) if you want to change that, and
[Why the fallback matters](#why-the-fallback-matters) for why it is not something a
consumer could patch downstream.

## Install

```sh
npm install @marianmeres/design-tokens
```

```sh
deno add jsr:@marianmeres/design-tokens
```

## Usage

```ts
import { generateThemeCss } from "@marianmeres/design-tokens";
import type { ThemeSchema } from "@marianmeres/design-tokens";

const theme: ThemeSchema = {
	light: {
		colors: {
			intent: {
				primary: { DEFAULT: "#2563eb", foreground: "#ffffff" },
				accent: { DEFAULT: "#8b5cf6", foreground: "#ffffff" },
				destructive: { DEFAULT: "#dc2626", foreground: "#ffffff" },
				warning: { DEFAULT: "#f59e0b", foreground: "#000000" },
				success: { DEFAULT: "#16a34a", foreground: "#ffffff" },
				// Optional fourth semantic intent (all bundled themes include it,
				// as this near-grey blue).
				info: { DEFAULT: "#57709f", foreground: "#ffffff" },
			},
			role: {
				paired: {
					background: { DEFAULT: "#ffffff", foreground: "#171717" },
					muted: { DEFAULT: "#f5f5f5", foreground: "#737373" },
					surface: { DEFAULT: "#e5e5e5", foreground: "#171717" },
					// Optional extra elevation (all bundled themes include it).
					"surface-1": { DEFAULT: "#d4d4d4", foreground: "#171717" },
				},
				single: {
					foreground: "#171717",
					// A translucent tint of the foreground, so it shows on every
					// fill layer (page, muted, surface, surface-1): as a card
					// outline and as a divider drawn on a surface alike. All
					// bundled themes use the foreground at 15%, in both modes.
					border: { DEFAULT: "rgba(23, 23, 23, 0.15)" },
					input: { DEFAULT: "#ffffff" },
					ring: "rgba(37, 99, 235, 0.25)",
				},
			},
		},
	},
};

// The prefix's trailing dash is optional — "my" and "my-" are equivalent.
const css = generateThemeCss(theme, "my-");
// → :root { --my-color-primary: #2563eb; ... }
```

## Pre-built CSS

All bundled themes are available as pre-built CSS files with the `stuic-` prefix (npm only):

```html
<link rel="stylesheet" href="node_modules/@marianmeres/design-tokens/css/mauve-teal.css">
```

These are built with the default `fallback: "supports"`, so they render correctly on
pre-2023 engines without any work on your side.

Or via bundler import:

```ts
import "@marianmeres/design-tokens/css/mauve-teal.css";
```

## Creating a custom theme

Use the bundled `colors` map (Tailwind palette including v4.2 additions) to avoid looking up hex values:

```ts
import { colors, generateThemeCss, rgba } from "@marianmeres/design-tokens";
import type { ThemeSchema } from "@marianmeres/design-tokens";

const myTheme: ThemeSchema = {
	light: {
		colors: {
			intent: {
				primary: { DEFAULT: colors.blue[600], foreground: colors.white },
				accent: { DEFAULT: colors.violet[500], foreground: colors.white },
				destructive: { DEFAULT: colors.red[600], foreground: colors.white },
				warning: { DEFAULT: colors.amber[500], foreground: colors.black },
				success: { DEFAULT: colors.emerald[600], foreground: colors.white },
				info: { DEFAULT: colors.sky[600], foreground: colors.white },
			},
			role: {
				paired: {
					background: {
						DEFAULT: colors.slate[50],
						foreground: colors.slate[900],
					},
					muted: {
						DEFAULT: colors.slate[100],
						foreground: colors.slate[500],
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
					border: { DEFAULT: rgba(colors.slate[900], 0.15) },
					input: { DEFAULT: colors.slate[50], hover: colors.slate[100] },
					ring: rgba(colors.blue[600], 0.25),
				},
			},
		},
	},
	// dark: { ... }  // optional
};

const css = generateThemeCss(myTheme, "my-");
```

Hover/active states are auto-derived via `color-mix(in oklab, ...)` when omitted. You can
provide explicit values to override the derivation.

`primary` and `accent` are the brand and can be any hue. `destructive`, `warning`,
`success` and `info` are semantic, so pick them to stay apart from one another. `info`
(neutral information: a planned job, a notice) is the one optional intent. Every bundled
theme defines it, as a near-grey blue that stays quieter than the other three (the
Tailwind palette has no such colour, so it is a literal there: `#57709f` on a light page,
`#6b88b8` on a dark one). A schema without `info` generates no `--{prefix}color-info*`
tokens, so CSS written for arbitrary schemas references them with a fallback:
`var(--app-color-info, var(--app-color-accent))`. See
[`IntentOptionalKey`](API.md#intentoptionalkey).

The `rgba()` helper is the `color-mix()`-free way to write a translucent tint. It is
exactly equivalent to `color-mix(in srgb, <color> 25%, transparent)` — mixing with
`transparent` is premultiplied, so only alpha changes — but it needs no modern-browser
support and it keeps your schema free of expressions the generator has to work around.

`border` is written this way on purpose. A solid border picked from the same ladder as
the fills inevitably equals one of them in some mode, and a divider drawn on that layer
disappears. A translucent foreground tint contrasts with whatever it is painted on. It is
translucent, though: two overlapping borders read darker, and a fill painted in `border`
shows what is under it.

### Building one in the preview builder

The [theme preview builder](theme-preview-builder/) can write the schema for you. Open
**Build a theme** and pick a primary colour: it proposes an accent and grey surfaces, and
derives the text colours, the semantic colours, the borders and the whole dark mode, with
light and dark previewed side by side. Changing the accent, the surfaces or a shade
rebuilds the theme. Text keeps a 4.5:1 contrast, and the semantic colours are moved away
from your brand colours; where they cannot be (a red primary leaves no clearly different
`destructive`), the builder says so.

The surfaces can be one of the nine greys or one of the palette's colours. A colour tints
the light-mode layers, gently on a white page and fully on a tinted one, while the text
stays in the grey nearest that colour's hue. Dark mode uses that grey too, unless you
pick the coloured dark page, which is drawn in the colour's own dark steps.

The address bar holds the whole recipe, so the link opens the same theme anywhere.
**Save…** keeps a theme in the picker, in that browser. **Export to clipboard** gives the
theme file, written with the `colors` map like the example above.

## Overriding a bundled theme

To tweak an existing theme rather than author a full schema — "amber-olive-safari,
but primary is indigo" — merge sparse overrides over the bundled base with
`mergeThemeSchema` and generate from the merged result:

```ts
import { generateThemeCss, mergeThemeSchema } from "@marianmeres/design-tokens";
import { amberOliveSafari } from "@marianmeres/design-tokens/themes";

const theme = mergeThemeSchema(amberOliveSafari, {
	light: {
		colors: {
			intent: { primary: { DEFAULT: "#4f46e5", foreground: "#ffffff" } },
		},
	},
});

const css = generateThemeCss(theme, "app-");
```

An override replaces the whole entry — the base's explicit `hover`/`active`/`foreground`
for that entry are gone, not inherited (they would no longer match your new `DEFAULT`;
omitted states are auto-derived from it instead). To keep parts of the base entry,
spread it yourself: `{ ...amberOliveSafari.light.colors.intent.primary, DEFAULT: "#4f46e5" }`.
An absent or empty mode (`dark: {}`) leaves the base mode untouched, and a key the
base does not have is an error — both in the `ThemeSchemaOverrides` type and at runtime.

Prefer literal color values (hex, or `colors.indigo[600]` from the bundled palette) over
`var()` references in overrides: a value like `var(--color-indigo-600)` cannot be
resolved at build time, so those tokens lose their precomputed legacy-browser fallback.

Do **not** try to override by layering a second generated stylesheet over a base theme's
CSS — the generator rejects sparse schemas whose output would reference tokens they never
declare (the common override shapes), and even a sparse schema that does generate breaks
subtly when layered, on engines without `color-mix()` support, while looking fine on
modern ones. Merge the schemas, generate one stylesheet.

Since the merged output is derived from the installed base, run the generate step as
part of your build (e.g. a `prebuild` hook) rather than committing its output — that
way upstream theme improvements flow in with every dependency update. If you prefer
committing it, add a CI check that regenerating leaves the file unchanged.

## Flipping a theme

To swap a theme's two brand colours ("indigo-amber, but amber is the primary"), pass it
through `flipThemeSchema`:

```ts
import { flipThemeSchema, generateThemeCss } from "@marianmeres/design-tokens";
import { indigoAmber } from "@marianmeres/design-tokens/themes";

// amber primary, indigo accent
const css = generateThemeCss(flipThemeSchema(indigoAmber), "app-");
```

`primary` and `accent` exchange their whole entries in every mode, each colour keeping its
own `foreground`, and `ring` becomes the new primary at the alpha it already had. Nothing
else changes: the stylesheet carries the same colours under exchanged names.

A flip moves colours, it does not judge them. An accent is often brighter than a primary
(white text on a 500 shade), which is fine for an accent and weak on the main button, so
look at the result before you ship it. The
[theme preview builder](theme-preview-builder/) has a **Flip** toggle for that. To adjust
a flip, merge over it: `mergeThemeSchema(flipThemeSchema(theme), overrides)`.

## Checking a theme

A schema can be valid and still paint wrong. If `surface-1` has the same colour as
`muted`, a header band in `surface-1` disappears where it runs over a sidebar in `muted`.
The generator cannot reject that, because the stylesheet is fine. `lintThemeSchema`
reports it:

```ts
import { lintThemeSchema, mergeThemeSchema } from "@marianmeres/design-tokens";

const theme = mergeThemeSchema(base, brand); // check what you actually paint
const findings = lintThemeSchema(theme);
// [{ rule: "fill-collapse", mode: "light",
//    paths: ["colors.role.paired.muted", "colors.role.paired.surface-1"],
//    measured: 0, threshold: 0.01, message: "[light] … are the same colour …" }]
```

It reports three things, and never throws on the schema:

- `fill-collapse` — two of `background`, `muted`, `surface`, `surface-1` are closer than
  `minFillDistance` (ΔE_OK, default `0.01`);
- `border-invisible` — `border` drawn on a fill is below `minBorderContrast` (WCAG ratio,
  default `1.15`);
- `unresolvable` — a value it cannot measure (`var()`, `currentColor`, a translucent
  `background`), so that an empty result always means "checked and clean".

Equal fills can be deliberate (cards in the page's own colour), so keep the findings your
UI depends on and ignore the rest:

```ts
const mine = findings.filter(
	(f) =>
		f.paths.includes("colors.role.paired.muted") &&
		f.paths.includes("colors.role.paired.surface-1"),
);
if (mine.length) console.warn(mine.map((f) => f.message).join("\n"));
```

Every bundled theme passes at the defaults.

### Text contrast

`lintThemeSchema` does not grade text contrast. The
[theme preview builder](theme-preview-builder/) does, in its **Contrast** view. For the
theme on screen it lists the colour pairs text is usually read in: a layer's own text,
muted text on the other layers, the label on a colour fill, text on a tinted surface and
coloured text on the page. Each pair has a sample, its WCAG 2 contrast ratio and the level
it reaches, in light and in dark. The view follows colour edits and themes built in the
builder. Under it, a table lists every bundled theme, best first.

The levels are WCAG's. **AA** is 4.5:1, the minimum for text of any size, and **AAA** is
7:1. **AA large** is 3:1, which is enough only for large text (24px, or 18.66px bold, and
larger); a button label is usually smaller than that. WCAG has no contrast requirement at
level A. Not every pair of every bundled theme reaches AA: the table shows which do.

In a clone of this repository, `pnpm run contrast:report` prints the same numbers for
every bundled theme, and `pnpm run contrast:report cyan-violet` for one. The check is
tooling of this repository, not part of the package's API.

## Bundled themes

```ts
import { gray, stone, zinc } from "@marianmeres/design-tokens/themes";
import { generateThemeCss } from "@marianmeres/design-tokens";

const css = generateThemeCss(zinc, "app-");
```

Dynamic lookup via the registry (useful when the theme name comes from config):

```ts
import { bundledThemeNames, getBundledTheme } from "@marianmeres/design-tokens/themes";

const theme = getBundledTheme("mauveTeal");
if (theme) {
	const css = generateThemeCss(theme, "app-");
}
```

### Options

`generateThemeCss` and `generateCssTokens` accept an options object:

```ts
generateThemeCss(zinc, "app-", {
	fallback: "supports", // legacy-browser strategy (default) — see below
	deriveStates: false, // flat hover/active instead of derived states
	surfaceForegroundContrast: 70, // stronger contrast on surface-{intent}-foreground
	cssLayer: "tokens", // wrap output in @layer tokens { ... }
});
```

Note that `deriveStates: false` is a _design_ knob — it makes hover/active flat, but does
not remove `color-mix()` from the output (`surface-{intent}` tokens are derived regardless,
and author-supplied `color-mix()` values pass through). Use `fallback` for that.

## Legacy browsers

`color-mix()` needs Chrome/Edge 111+, Safari 16.2+, Firefox 113+. The `fallback` option
controls what older engines get:

| `fallback`            | Output                                                                                                      |
| --------------------- | ----------------------------------------------------------------------------------------------------------- |
| `"supports"`(default) | Normal output, plus a trailing `@supports not (...)` block with precomputed literals                        |
| `"static"`            | Statically resolvable `color-mix()` evaluated at build time to literals; unresolvable operands pass through |
| `"none"`              | `color-mix()` only; breaks on older engines                                                                 |

```css
/* fallback: "supports" */
:root {
	--app-color-primary: #27272a;
	--app-color-primary-hover: color-mix(in oklab, var(--app-color-primary), black 10%);
}
@supports not (color: color-mix(in oklab, red, blue)) {
	:root {
		--app-color-primary-hover: #202023;
	}
}
```

`"supports"` is the default because it is purely additive — the `:root` block is
byte-for-byte what `"none"` produces, so modern rendering cannot shift — at a cost of
roughly +28% output size (about +0.6 KB gzipped per theme).

Pick `"static"` if you want the smallest output (it is ~35% _smaller_ than `"none"`, since
hex literals are shorter than mix expressions) and you don't need derived tokens to track
runtime overrides of their base color. It also completes the Reboot bridge's `--bs-*-rgb`
companions, which can't exist while token values are expressions.

Values the generator cannot evaluate at build time — an author-supplied `oklch`/`hsl`
interpolation space, `currentColor`, an undefined variable — are left as-is rather than
approximated, so they are simply absent from the fallback block.

### Why the fallback matters

`color-mix()` in an ordinary declaration is harmless on old browsers: the declaration is
rejected at parse time and an earlier one wins, which is the standard progressive-
enhancement pattern. As a **token value** it behaves differently. Custom properties accept
almost any token sequence, so the declaration parses everywhere and only fails at
substitution — making the _using_ declaration invalid at computed-value time, which
resolves the property to `unset`: transparent for a background, inherited for `color`.

That failure is unreachable from consumer CSS. It happens after the cascade has picked a
winner, so an earlier declaration is not a fallback, and `var(--token, #333)` doesn't fire
either — the property is defined, its value is just unusable. The result is a control that
keeps its size, position, and hit area and simply stops being visible. Hence the fix lives
here rather than in consumer stylesheets.

## Reboot bridge

Maps design tokens to Bootstrap Reboot's `--bs-*` CSS variables:

```ts
import { generateThemedCss } from "@marianmeres/design-tokens/reboot";
import { zinc } from "@marianmeres/design-tokens/themes";

const css = generateThemedCss(zinc, "app-");
// → :root { --app-color-primary: ...; --bs-body-bg: ...; --bs-link-color: ...; }
```

Takes the same `fallback` option, defaulting to `"supports"`. Bootstrap derives alpha
variants via `rgba(var(--bs-foo-rgb), α)`, which needs a raw `r, g, b` triplet — so
`--bs-*-rgb` companions are only emitted for tokens that resolve to a literal color. Pass
`fallback: "static"` if you need them all.

## API

See [API.md](API.md) for the complete API documentation.

## Types

See [src/types.ts](src/types.ts) for the full type definitions (`TokenSchema`,
`ThemeSchema`, `ColorPair`, `ColorValue`, etc.).

## Development

Node LTS (`.node-version`), pnpm, Biome, `node:test`. The source is erasable-only
TypeScript that Node runs directly; `dist/` is built only for publishing to npm. JSR is
served the `.ts` source (`jsr.json`).

| Command                             | Does                                                          |
| ----------------------------------- | ------------------------------------------------------------- |
| `pnpm install`                      | installs the dev tooling                                      |
| `pnpm test` / `pnpm run test:watch` | `node --test` over `tests/**/*.test.ts`                       |
| `pnpm run test:deno`                | the same suite on Deno, resolved as JSR consumers see it      |
| `pnpm run typecheck`                | `tsc --noEmit` over `src`, `tests`, `scripts` and the preview |
| `pnpm run lint` / `pnpm run format` | `biome check .` read-only / with `--write`                    |
| `pnpm run ci`                       | typecheck + lint + test, what CI runs                         |
| `pnpm run build`                    | `tsc -p tsconfig.build.json` → `dist/`, plus `css/`           |
| `pnpm run css:build`                | regenerates `css/*.css` (`CSS_PREFIX` sets the prefix)        |
| `pnpm run themes:build`             | regenerates the `src/themes/mod.ts` barrel                    |
| `pnpm run preview:build`            | bundles the theme preview builder, cache-busted by hash       |
| `pnpm run contrast:report`          | prints the bundled themes' WCAG 2 text contrast               |
| `pnpm run jsr:check`                | `deno publish --dry-run` with the `package.json` version      |
| `pnpm run rp` / `pnpm run rpm`      | patch / minor release, then publish to npm and JSR            |

## License

[MIT](LICENSE)
