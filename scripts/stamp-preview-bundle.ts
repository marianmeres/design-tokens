// Cache-busts the preview's bundle: rewrites the page's `./dist/bundle.js` import to
// `./dist/bundle.js?v=<hash>`, the hash being the first 8 hex chars of the bundle's
// SHA-256 (the scheme `bundle --hash` names files by). A deploy then changes the URL
// only when the bundle changed, so a CDN never serves a stale copy and needs no purge.
// Runs after `bundle` in `preview:build`.

import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const BUNDLE = "theme-preview-builder/dist/bundle.js";
const PAGE = "theme-preview-builder/index.html";
const IMPORT = /(["'])\.\/dist\/bundle\.js(?:\?v=[0-9a-f]*)?\1/g;

const hash = createHash("sha256")
	.update(await readFile(BUNDLE))
	.digest("hex")
	.slice(0, 8);

const html = await readFile(PAGE, "utf8");
const found = html.match(IMPORT)?.length ?? 0;
if (found !== 1) {
	console.error(`${PAGE}: expected one "./dist/bundle.js" import, found ${found}`);
	process.exit(1);
}

const next = html.replace(IMPORT, `$1./dist/bundle.js?v=${hash}$1`);
if (next === html) {
	console.log(`${PAGE}: bundle import already at ?v=${hash}`);
} else {
	await writeFile(PAGE, next);
	console.log(`${PAGE}: bundle import stamped ?v=${hash}`);
}
