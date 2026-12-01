import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { URL } from "node:url";

// The committed preview page must import the committed bundle by its current hash, or a
// deploy serves a stale cached copy. Fix: `pnpm run preview:build`.
test("preview page imports the bundle at its current ?v= hash", async () => {
	const dir = new URL("../theme-preview-builder/", import.meta.url);
	const hash = createHash("sha256")
		.update(await readFile(new URL("dist/bundle.js", dir)))
		.digest("hex")
		.slice(0, 8);
	const html = await readFile(new URL("index.html", dir), "utf8");
	const found = [...html.matchAll(/["']\.\/dist\/bundle\.js(\?v=[0-9a-f]*)?["']/g)];
	assert.equal(found.length, 1, "one ./dist/bundle.js import");
	assert.equal(found[0][1], `?v=${hash}`, "run `pnpm run preview:build`");
});
