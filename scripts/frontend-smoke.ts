import assert from "node:assert/strict";

const origin = process.env.COUNCIL_ORIGIN ?? "http://127.0.0.1:3210";
const bodies = new Map<string, string>();
for (const path of ["/", "/index.html", "/app.js", "/styles.css"]) {
  const response = await fetch(new URL(path, origin));
  assert.equal(response.status, 200, `${path} must load`);
  assert.match(response.headers.get("cache-control") ?? "", /\bno-store\b/, `${path} must not be cached`);
  assert.match(response.headers.get("cdn-cache-control") ?? "", /\bno-store\b/, `${path} must bypass shared caches`);
  bodies.set(path, await response.text());

  // Reproduce browsers revalidating HTML using the bundled file's old mtime.
  const revalidated = await fetch(new URL(path, origin), {
    headers: { "If-Modified-Since": "Sat, 20 Oct 2018 01:46:40 GMT" },
  });
  assert.equal(revalidated.status, 200, `${path} must not reuse a document based on the old bundled timestamp`);
  assert.equal(await revalidated.text(), bodies.get(path), `${path} must return the current content`);
  console.log(`PASS ${path}: no-store and current content on conditional requests`);
}

const html = bodies.get("/")!;
assert.equal(html, bodies.get("/index.html"), "Homepage and direct HTML must serve the same version");
assert.match(html, /<script\b[^>]*src="\/app\.js"/, "Homepage must load the checked script");
assert.match(html, /<link\b[^>]*href="\/styles\.css"/, "Homepage must load the checked stylesheet");
const ids = new Set(Array.from(html.matchAll(/\bid="([^"]+)"/g), match => match[1]));
for (const match of bodies.get("/app.js")!.matchAll(/\$\(['"]([^'"]+)['"]\)/g)) {
  assert.ok(ids.has(match[1]), `JavaScript expects missing HTML control #${match[1]}`);
}
console.log("PASS homepage, script, stylesheet, and required controls match");
