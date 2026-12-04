"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
class Vec {
  constructor(...values){this.set(...(values.length?values:[0,0,0]));}
  set(...values){this.values=values;return this;}
  get x(){return this.values[0];} get y(){return this.values[1];} set y(value){this.values[1]=value;}
  copy(other){return this.set(...other.values);}
  lerp(other,f){return this.set(...this.values.map((v,i)=>v+(other.values[i]-v)*f));}
  subVectors(a,b){return this.set(...a.values.map((v,i)=>v-b.values[i]));}
  length(){return Math.hypot(...this.values);}
  lengthSq(){return this.dot(this);}
  multiplyScalar(f){return this.set(...this.values.map(v=>v*f));}
  addScaledVector(other,f){return this.set(...this.values.map((v,i)=>v+other.values[i]*f));}
  dot(other){return this.values.reduce((s,v,i)=>s+v*other.values[i],0);}
  normalize(){return this.multiplyScalar(1/(this.length()||1));}
}
class Group {
  constructor() {
    this.children = [];
    const vector = () => new Vec();
    this.position = vector();
    this.scale = vector();
    this.rotation = {};
    this.visible=true;
    this.quaternion={setFromUnitVectors(){}};
  }
  localToWorld(p){return p.addScaledVector(this.position,1);}
  worldToLocal(p){return p.addScaledVector(this.position,-1);}
  add(...objects) { this.children.push(...objects); }
  removeFromParent() { this.removed = true; }
}
class Resource { constructor(...args){this.args=args;} dispose() { this.disposed = true; } }
class Mesh extends Group {
  constructor(geometry, material) { super(); Object.assign(this, {geometry, material}); }
}
let disposedControllers = 0;
const F = {Settings: {}, PicoModels: {build: () => ({group: new Group(), dispose() { disposedControllers++; }})}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../js/avatar-model.js"), "utf8"), {
  window: {FKCVR: F}, document: {createElement: () => ({getContext: () => ({fillRect() {}, fillText() {}})})},
  AFRAME: {THREE: {Group, Mesh, Vector3:Vec, SphereGeometry: Resource, CylinderGeometry: Resource, TorusGeometry: Resource,
    BoxGeometry: Resource, MeshStandardMaterial: Resource, CanvasTexture: Resource,
    Sprite: class extends Group { constructor(material) { super(); this.material = material; } },
    SpriteMaterial: class extends Resource { constructor(options) { super(); Object.assign(this, options); } }}}
});
const models = F.AvatarModels;
assert.deepEqual(models.appearance("participant"), models.appearance("participant"));
const looks = Array.from({length: 30}, (_, i) => models.appearance("participant-" + i));
const share = Array.from({length: 2048}, (_,i)=>models.appearance(`session-${i}`).feminine)
  .filter(Boolean).length / 2048;
assert.ok(share > 0.45 && share < 0.55);
assert.equal(models.feminineLook({form:"slim",style:"hat"},false),true);
assert.equal(models.feminineLook({form:"classic",style:"hat"},false),models.feminineLook({form:"classic",style:"hat"},true));
assert.equal(new Set(looks.map(look => look.accessory)).size, 3);
assert.ok(new Set(looks.map(look => look.color)).size > 1);
const avatar = models.build("participant");
assert.equal(avatar.group.children.length, 4);
assert.ok(avatar.head.children.length >= 7);
assert.ok(avatar.body.children.length >= 2);
const forearms=avatar.body.children.filter(mesh=>mesh.name==="avatar-forearm");
assert.equal(forearms.length,2);
avatar.left.position.set(-.25,-.42,-.32);avatar.right.position.set(.25,-.42,-.32);
avatar.updateArms(false);assert.ok(forearms.every(mesh=>mesh.visible&&mesh.scale.y>0));
const controllerForearm=forearms[0].position.values.slice();
avatar.updateArms(true);assert.notDeepEqual(forearms[0].position.values,controllerForearm);
avatar.left.visible=false;avatar.updateArms(true);assert.equal(forearms[0].visible,false);
avatar.body.visible=false;avatar.updateArms(true);assert.equal(forearms[1].visible,false);
avatar.setHands(true);
assert.equal(avatar.left.children[0].visible, false);
assert.equal(avatar.right.children[1].visible, true);
avatar.setHands(false);
assert.equal(avatar.right.children[0].visible, true);
assert.equal(avatar.left.children[1].visible, false);
assert.equal(models.showsHands(), false);
F.Settings.showPointingHands = true;
assert.equal(models.showsHands(), true);
F.Tutorial = {active: true};
assert.equal(models.showsHands(), false);
avatar.dispose();
assert.equal(disposedControllers, 2);
assert.equal(avatar.group.removed, true);
assert.equal(avatar.head.children[0].geometry.disposed, true);
assert.equal(avatar.left.children[1].children[0].material.disposed, true);
for (const style of ["hat", "monocle", "cape", "glasses", "mohawk", "hair", "crown", "antenna", "headband", "none"]) {
  const custom = models.build("participant", {name: "Laborfuchs", form: "slim", color: "#31749b", style});
  const badge = custom.body.children.at(-1);
  assert.ok(badge.material.map);
  custom.dispose();
  assert.equal(badge.material.map.disposed, true);
}
const narrow = models.build("one", {form: "slim", style: "none"});
const broad = models.build("two", {form: "broad", style: "cape"});
for (const form of ["slim", "round", "oval", "classic"]) {
  const model = models.build("rear", {form, style: "none"});
  const [skull] = model.head.children;
  const hair = model.head.children.find(mesh => mesh.name === "hair-back");
  assert.ok(hair && hair.position.values[2] + hair.scale.values[2] > skull.position.values[2] + skull.scale.values[2]);
  assert.ok(hair.position.values[1] - hair.scale.values[1] < skull.position.values[1] - skull.scale.values[1]);
  model.dispose();
}
assert.ok(broad.head.children[0].scale.values[0] > narrow.head.children[0].scale.values[0] * 1.5);
assert.ok(broad.body.children[0].scale.values[0] > narrow.body.children[0].scale.values[0] * 1.5);
assert.notEqual(broad.body.children[0].scale.values[1], narrow.body.children[0].scale.values[1]);
for (const form of ["broad", "compact"]) {
  const model = models.build("jaw", {form, style: "none"});
  const jaw = model.head.children[1];
  const mouth = model.head.children.at(-1);
  assert.ok(mouth.position.values[2] < jaw.position.values[2] - jaw.scale.values[2], "Mund liegt vor dem Kiefer");
  model.dispose();
}
narrow.dispose();
broad.dispose();
const animals=Object.keys(require("../js/avatar-profile.js").animals);
assert.equal(animals.length,17);
for(const form of animals){
  const animal=models.build("animal",{form,style:"none"});
  const skull=animal.head.children.find(mesh=>mesh.name===`animal-${form}`);
  const torso=animal.body.children.find(mesh=>mesh.name==="animal-torso");
  assert.ok(skull&&torso,form);assert.equal(torso.material,skull.material);
  assert.ok(animal.body.children.length<=6);
  assert.deepEqual(torso.geometry.args,[1,10,8]);
  const tail=animal.body.children.find(mesh=>mesh.name==="animal-tail");
  assert.equal(Boolean(tail),!["koala","frog"].includes(form));
  animal.dispose();assert.equal(torso.geometry.disposed,true);
}
console.log("Avatar: stabiles Aussehen, Körperteile, Zeigehände und Freigabe geprüft.");
const {choices, styleGroups, formGroups, normalize} = require("../js/avatar-profile.js");
assert.equal(choices.style.length,35);
assert.equal(choices.color.length,15);
assert.equal(Object.keys(styleGroups.Frisuren).length,7);
const grouped=groups=>Object.values(groups).flatMap(group=>Object.keys(group));
assert.deepEqual(grouped(styleGroups).sort(),[...choices.style].sort());
assert.deepEqual(grouped(formGroups).sort(),[...choices.form].sort());
for(const style of choices.style.slice(10)){
  for(const form of ["broad","fox"]){
    const plain=models.build("style",{form,style:"none"});
    const styled=models.build("style",normalize({form,style,color:"#74b998"}));
    const count=avatar=>avatar.head.children.length+avatar.body.children.length;
    assert.ok(count(styled)>count(plain),`${form}: ${style} ergänzt Geometrie`);
    assert.ok(count(styled)-count(plain)<=9,`${style}: höchstens neun einfache Meshes`);
    plain.dispose();styled.dispose();
  }
}