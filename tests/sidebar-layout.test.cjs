"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
// Check the structural containers only; do not depend on text, CSS or asset versions.
const stack = [], parents = new Map();
for (const [tag, closing, name, attrs] of html.replace(/<!--[\s\S]*?-->/g, "").matchAll(/<(\/?)(body|section|aside|div|a-scene|p|button)\b([^>]*)>/gi)) {
  if (closing) {
    assert.equal(stack.pop()?.name, name, `Unerwartetes ${tag}`);
  } else {
    const id = /\sid="([^"]+)"/.exec(attrs)?.[1];
    if (id) parents.set(id, stack.map(el => el.id || el.name));
    stack.push({name, id});
  }
}
assert.equal(stack.length, 0);
for (const id of ["panel", "scene", "spectator-toolbar"]) assert.deepEqual(parents.get(id), ["body"], id);
for (const id of ["single-entry", "multiplayer-toggle", "spectator-toggle", "status"]) assert.ok(parents.get(id)?.includes("panel"), id);