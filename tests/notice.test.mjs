import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";

// The formatter constructs DOM nodes. Use minimal stand-ins without a browser or live database.
class TextNode {
  constructor(text) {
    this.textContent = text;
  }
}
globalThis.Text = TextNode;
globalThis.document = {
  createTextNode: (text) => new TextNode(text),
  createElement: (tagName) => ({ tagName }),
};

const server = await createServer({ server: { middlewareMode: true, watch: null } });
after(() => server.close());
const { groupRows } = await server.ssrLoadModule("/src/libs/couch.svelte.ts");

function row(fields) {
  const groups = groupRows([{ _id: "1", timestamp: 1700000000, sender: "nick", channel: "test", ...fields }]);
  return [...groups.values()][0][0];
}
const content = (view) => view.html.map((node) => node.textContent ?? node.innerText).join("");

test("renders notice-only documents", () => {
  const view = row({ notice: "Service announcement" });
  assert.equal(content(view), "Service announcement");
  assert.equal(view.sender, "nick");
});

test("formats notice links and keeps markup as text", () => {
  const view = row({ notice: "<b>announcement</b> https://example.org" });
  assert.equal(view.html.find((node) => node.tagName === "a")?.href, "https://example.org");
  assert.equal(content(view), "<b>announcement</b> https://example.org");
});

test("preserves ordinary message, topic, and empty document handling", () => {
  assert.equal(content(row({ message: "hello", notice: "other" })), "hello");
  assert.equal(content(row({ topic: "literal `topic`" })), "literal `topic`");
  assert.equal(content(row({})), "");
});
