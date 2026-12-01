// Prints the text contrast of the bundled themes, by WCAG 2 (`pnpm run contrast:report`).
// With no argument: every theme with the level each mode reaches, then every measured
// pair across the themes, which shows whether a weak pair is one theme's or a habit of
// all of them. With a theme name (`pnpm run contrast:report cyan-violet`): that theme's
// pairs. The output is Markdown tables. It is a report, not a gate: it always exits 0
// for a theme it can measure.
//
// The measuring is the preview builder's (theme-preview-builder/src/contrast.ts), so
// the numbers are the ones its Contrast view shows.

import { bundledThemes } from "../src/themes/mod.ts";
import type { ThemeSchema } from "../src/types.ts";
import {
	CONTRAST_GROUPS,
	CONTRAST_LEVEL_LABELS,
	CONTRAST_THRESHOLDS,
	type ContrastLevel,
	type ContrastResult,
	checkThemeContrast,
	formatRatio,
	type ThemeContrast,
} from "../theme-preview-builder/src/contrast.ts";

const kebab = (name: string): string => name.replace(/([A-Z])/g, "-$1").toLowerCase();
const label = (level: ContrastLevel | null): string =>
	level ? CONTRAST_LEVEL_LABELS[level] : "not measured";
const pairName = (r: ContrastResult): string => `${r.text} on ${r.on}`;

/** A Markdown table with padded cells, so it also reads as plain text. */
function table(head: string[], rows: string[][], right: number[] = []): string {
	const width = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)));
	const line = (cells: string[]) =>
		`| ${cells
			.map((c, i) =>
				right.includes(i) ? c.padStart(width[i]) : c.padEnd(width[i]),
			)
			.join(" | ")} |`;
	const rule = `| ${width
		.map((w, i) => (right.includes(i) ? `${"-".repeat(w - 1)}:` : "-".repeat(w)))
		.join(" | ")} |`;
	return [line(head), rule, ...rows.map(line)].join("\n");
}

const themes = (Object.entries(bundledThemes) as [string, ThemeSchema][]).map(
	([name, theme]) => ({ name: kebab(name), report: checkThemeContrast(theme) }),
);

const LEGEND = [
	`AAA: ${CONTRAST_THRESHOLDS.AAA}:1 and up. AA: ${CONTRAST_THRESHOLDS.AA}:1 and up, the minimum for text of any size.`,
	`AA large: ${CONTRAST_THRESHOLDS["AA-large"]}:1 and up, the minimum for large text only (24px, or 18.66px bold).`,
	`Fail: under ${CONTRAST_THRESHOLDS["AA-large"]}:1. WCAG has no contrast requirement at level A.`,
].join("\n");

function themeDetail(name: string, report: ThemeContrast): string {
	const out = [`# Text contrast: ${name}`, "", LEGEND];
	for (const mode of ["light", "dark"] as const) {
		const checked = report[mode];
		if (!checked) continue;
		const { summary, results } = checked;
		const ok = summary.counts.AAA + summary.counts.AA;
		out.push(
			"",
			`## ${mode}: ${label(summary.level)}`,
			"",
			`${ok} of ${summary.pairs} pairs reach AA, ${summary.counts["AA-large"]} only for large text, ${summary.counts.fail} fail.`,
		);
		for (const group of CONTRAST_GROUPS) {
			const rows = results.filter((r) => r.group === group.id);
			if (!rows.length) continue;
			out.push(
				"",
				`### ${group.title}`,
				"",
				table(
					["Text", "On", "Ratio", "Level"],
					rows.map((r) => [r.text, r.on, formatRatio(r.ratio), label(r.level)]),
					[2],
				),
			);
		}
	}
	return out.join("\n");
}

function overview(): string {
	// best first: fewest failing pairs, then fewest large-only, then by name
	const sorted = [...themes].sort(
		(a, b) =>
			a.report.summary.counts.fail - b.report.summary.counts.fail ||
			a.report.summary.counts["AA-large"] - b.report.summary.counts["AA-large"] ||
			a.name.localeCompare(b.name),
	);
	const reaching = (level: ContrastLevel) =>
		themes.filter((t) => t.report.summary.level === level).length;
	const out = [
		`# Text contrast of the ${themes.length} bundled themes`,
		"",
		LEGEND,
		"",
		`Every pair at AA or better: ${reaching("AA") + reaching("AAA")} themes. ` +
			`Every pair at 3:1 or better, some for large text only: ${reaching("AA-large")}. ` +
			`A pair under 3:1: ${reaching("fail")}.`,
		"",
		"## Themes",
		"",
		"The level is that of the mode's weakest pair. The counts are pairs, both modes together.",
		"",
		table(
			["Theme", "Light", "Dark", "AA", "AA large", "Fail", "Weakest pair"],
			sorted.map(({ name, report }) => {
				const { counts, weakest } = report.summary;
				return [
					name,
					label(report.light.summary.level),
					label(report.dark?.summary.level ?? null),
					`${counts.AAA + counts.AA}/${report.summary.pairs}`,
					String(counts["AA-large"]),
					String(counts.fail),
					weakest
						? `${formatRatio(weakest.ratio)} ${pairName(weakest)} (${weakest.mode})`
						: "",
				];
			}),
			[3, 4, 5],
		),
	];

	// every pair across the themes
	const rows: string[][] = [];
	const all = themes.flatMap(({ name, report }) =>
		[...report.light.results, ...(report.dark?.results ?? [])].map((r) => ({
			...r,
			theme: name,
		})),
	);
	const ids = [...new Set(all.map((r) => r.id))];
	for (const group of CONTRAST_GROUPS) {
		for (const id of ids) {
			for (const mode of ["light", "dark"] as const) {
				const measured = all
					.filter((r) => r.id === id && r.mode === mode && r.group === group.id)
					.filter((r): r is typeof r & { ratio: number } => r.ratio !== null)
					.sort((a, b) => a.ratio - b.ratio);
				if (!measured.length) continue;
				const below = (limit: number) =>
					String(measured.filter((r) => r.ratio < limit).length);
				rows.push([
					pairName(measured[0]),
					mode,
					formatRatio(measured[0].ratio),
					formatRatio(measured[Math.floor(measured.length / 2)].ratio),
					below(CONTRAST_THRESHOLDS.AA),
					below(CONTRAST_THRESHOLDS["AA-large"]),
					measured[0].theme,
				]);
			}
		}
	}
	out.push(
		"",
		"## Pairs",
		"",
		`How each pair does across the ${themes.length} themes: the lowest and the median ratio, and how many themes are under 4.5:1 and under 3:1.`,
		"",
		table(
			["Pair", "Mode", "Lowest", "Median", "Under 4.5", "Under 3", "Lowest in"],
			rows,
			[2, 3, 4, 5],
		),
	);
	return out.join("\n");
}

const wanted = process.argv[2];
if (wanted) {
	const found = themes.find((t) => t.name === kebab(wanted));
	if (!found) {
		console.error(
			`No bundled theme "${wanted}". Known: ${themes.map((t) => t.name).join(", ")}`,
		);
		process.exit(1);
	}
	console.log(themeDetail(found.name, found.report));
} else {
	console.log(overview());
}
