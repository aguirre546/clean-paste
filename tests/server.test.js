import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "../server.js";

describe("static server", () => {
  let server;
  let baseUrl;

  before(async () => {
    server = createServer();
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it("serves the app shell", async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type"), /text\/html/);
    const body = await res.text();
    assert.match(body, /CleanPaste/);
  });

  it("serves the transformation module", async () => {
    const res = await fetch(`${baseUrl}/lib/cleanpaste.js`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type"), /javascript/);
    const body = await res.text();
    assert.match(body, /export function applyTransform/);
  });

  it("rejects path traversal", async () => {
    const res = await fetch(`${baseUrl}/%2e%2e/package.json`);
    assert.ok(res.status === 403 || res.status === 404);
    const body = await res.text();
    assert.doesNotMatch(body, /"name": "clean-paste"/);
  });

  it("returns 404 for missing files", async () => {
    const res = await fetch(`${baseUrl}/missing.txt`);
    assert.equal(res.status, 404);
  });
});
