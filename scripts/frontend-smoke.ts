import assert from "node:assert/strict";

const origin = process.env.COUNCIL_ORIGIN ?? "http://127.0.0.1:3210";
const response = await fetch(new URL("/", origin));
assert.equal(response.status, 200, "Homepage must load");
assert.match(
  response.headers.get("cache-control") ?? "",
  /\bno-store\b/,
  "Homepage must not be cached",
);
assert.match(
  response.headers.get("cdn-cache-control") ?? "",
  /\bno-store\b/,
  "Homepage must bypass shared caches",
);
const html = await response.text();
assert.match(html, /<title>Council of Suburban Dads<\/title>/);
for (const id of [
  "meeting-controls",
  "topic-form",
  "topic",
  "vip",
  "start-button",
  "workflow-heading",
  "proof-grid",
  "invalid-button",
  "name-hank",
  "name-dale",
  "name-bill",
]) {
  assert.ok(
    html.includes(`id="${id}"`),
    `Server-rendered page is missing #${id}`,
  );
}
assert.equal(
  (html.match(/class="proof-item/g) ?? []).length,
  12,
  "All workflow primitives must be server-rendered",
);
assert.match(html, /aria-label="Meeting progress"/);
assert.match(html, /Workflow inspector/);
assert.equal((html.match(/<select\b/g) ?? []).length, 1, "One topic picker must guide the first run");
assert.equal((html.match(/id="start-button"/g) ?? []).length, 1, "One start action must guide the first run");
console.log(
  "PASS single topic picker and start action, prominent live workflow, and twelve workflow primitives",
);

const revalidated = await fetch(new URL("/", origin), {
  headers: { "If-Modified-Since": "Sat, 20 Oct 2018 01:46:40 GMT" },
});
assert.equal(
  revalidated.status,
  200,
  "An old bundled timestamp must not reuse the document",
);
assert.match(await revalidated.text(), /id="topic-form"/);
const legacy = await fetch(new URL("/index.html", origin), {
  redirect: "manual",
});
assert.equal(
  legacy.status,
  308,
  "Legacy HTML links must redirect to the Next.js homepage",
);
assert.equal(new URL(legacy.headers.get("location")!, origin).pathname, "/");
console.log(
  "PASS current HTML on conditional requests and legacy homepage redirect",
);

const assets = new Set(
  Array.from(
    html.matchAll(/(?:src|href)="([^"?#]+\.(?:js|css))(?:\?[^"#]*)?"/g),
    (match) => match[1],
  ),
);
assert.ok(
  [...assets].some(
    (path) => path.startsWith("/_next/") && path.endsWith(".js"),
  ),
  "Next.js client bundles must load",
);
assert.ok(
  [...assets].some(
    (path) => path.startsWith("/_next/") && path.endsWith(".css"),
  ),
  "Bundled styles must load",
);
for (const path of [...assets, "/favicon.svg"]) {
  const asset = await fetch(new URL(path, origin));
  assert.equal(asset.status, 200, `${path} must load`);
  assert.match(
    asset.headers.get("content-type") ?? "",
    path.endsWith(".css")
      ? /text\/css/
      : path.endsWith(".svg")
        ? /image\/svg\+xml/
        : /(?:javascript|ecmascript)/,
  );
}
console.log(`PASS ${assets.size} Next.js JavaScript/CSS assets and favicon`);

const health = await fetch(new URL("/api/health", origin));
assert.equal(health.status, 200);
assert.match(health.headers.get("cache-control") ?? "", /\bno-store\b/);
assert.equal((await health.json()).primitives, 12);
console.log("PASS uncached Next.js health route");

for (const [label, path, body, headers, status] of [
  [
    "same-origin unsupported topic",
    "/api/sessions",
    '{"topic":"propane"}',
    { origin },
    400,
  ],
  ["malformed JSON", "/api/sessions", "{", {}, 400],
  ["invalid JSON shape", "/api/sessions", "[]", {}, 400],
  [
    "oversized body",
    "/api/sessions",
    JSON.stringify({ topic: "x".repeat(8192) }),
    {},
    413,
  ],
  [
    "cross-origin action",
    "/api/sessions",
    "{}",
    { origin: "https://example.invalid" },
    403,
  ],
  ["invalid meeting ID", "/api/sessions/invalid/cue", "{}", {}, 400],
] as const) {
  const result = await fetch(new URL(path, origin), {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });
  assert.equal(result.status, status, `${label} must return ${status}`);
  assert.equal(
    typeof (await result.json()).error,
    "string",
    `${label} must return a JSON error`,
  );
}
console.log(
  "PASS API validation, JSON errors, body limits, and same-origin protection",
);
