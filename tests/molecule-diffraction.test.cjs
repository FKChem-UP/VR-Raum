"use strict";

const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const entities = new Map();
const F = {RoomBuilder: {build: () => 17}, create(_tag, attrs) {
  const el = {setAttribute(name, value) { this[name] = value; }};
  entities.set(attrs.id, el); return el;
}};
let spec;
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../js/molecule-diffraction.js"), "utf8"), {
  window: {FKCVR: F}, AFRAME: {THREE: {}, registerComponent(_id, component) { spec = component; }},
  document: {getElementById: id => entities.get(id)}
});
const {geometry, initial, contributions, command, bragg, density} = F.MoleculeDiffraction;
const state = initial();
assert.equal(geometry(state).d, 5);
assert.equal(bragg("010", 0), bragg("010", 1));
assert.ok(bragg("100", 1) < bragg("100", 0));
assert.ok(bragg("200", 0) > bragg("100", 0));
assert.ok(contributions(state).intensity < 0.6);
command(state, "010");
assert.ok(contributions(state).intensity > 0.90);
for (const family of ["100", "010", "200"]) {
  command(state, family);
  const matched = contributions(state);
  assert.equal(matched.g.matched, true);
  assert.equal(matched.terms.length, 27);
  assert.equal(new Set(matched.terms.map(t=>`${t.n},${t.column}`)).size,9);
  for (const [i,row] of matched.elemental.entries()) assert.ok(Math.abs(Math.hypot(...row) - 9*[7,8,17][i]) < 1e-8);
  assert.equal(Math.hypot(...matched.atomic[0]),7);
  for (const term of matched.terms) {
    assert.equal(term.p[1-matched.g.axis], matched.terms.find(t=>t.id===term.id&&t.n===0&&t.column===0).p[1-matched.g.axis]+term.column*matched.g.lengths[1-matched.g.axis]);
  }
  command(state, "off");
  const off = contributions(state);
  assert.equal(off.g.matched, false);
  assert.ok(off.intensity < 1e-20);
  assert.ok(off.atomic.every(z => Math.hypot(...z) > 6));
  command(state, "single");
  assert.equal(contributions(state).terms.length, 3);
  assert.ok(contributions(state).intensity > 1e-4);
  command(state, "single");
}
let integral = 0;
for (let i = 0; i < 300; i++) integral += density(0, 0, i / 300) * 5 / 300;
assert.ok(Math.abs(integral - 32) < 1e-8);
assert.notEqual(density(0, 0, 0.394), density(0, 0, 0.394, false));
assert.notEqual(density(0, 0, 0.394), density(0, 0, 0.394, true, true));

assert.equal(F.RoomBuilder.build({}, {id: "vorlesung-4"}), 17);
assert.equal(entities.size, 0);
F.RoomBuilder.build({}, {id: "vorlesung-5"});
assert.equal(entities.get("fkc-molecule-diffraction")["fkc-molecule-diffraction"], "");
const tube = {paused: false, setShown(value) { this.paused = true; this.shown = value; }};
const mo = {setTeachingVisible(value) { this.shown = value; }};
entities.set("fkc-xray-experiment", {components: {"fkc-xray-demo": tube}});
entities.set("fkc-mo-xray-station", {components: {"fkc-mo-xray": mo}});
const demo = {...spec, visual: {}, state, switchPanel: {mesh: {}}, drawSwitch() {}, refresh() {}};
const hit = {el: {components: {"fkc-molecule-diffraction": demo}}, mesh: demo.switchPanel.mesh};
assert.ok(F.MoleculeDiffraction.activate(hit));
assert.equal(tube.shown, false); assert.equal(mo.shown, false); assert.equal(demo.visual.visible, true);
assert.ok(F.MoleculeDiffraction.activate(hit));
assert.equal(tube.shown, true); assert.equal(mo.shown, true); assert.equal(tube.paused, false);
console.log("NOCl-Beugung: Netzebenen, Zellbeiträge, Phasenauslöschung, Dichte und Demo-Wechsel geprüft.");