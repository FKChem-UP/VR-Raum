"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const src = fs.readFileSync(path.join(__dirname,"../js/display-settings.js"),"utf8");
class Color {
  constructor(value) { this.value=value; }
  clone() {return new Color(this.value);}
  copy(other) {this.value=other.value;return this;}
  multiplyScalar(factor) {this.value*=factor;return this;}
}
const shared = {color:new Color(0.5)};
const model = {color:new Color(0.4)};
const unrelated = {color:new Color(0.7)};
const el = (...materials) => ({object3D:{traverse(fn){materials.forEach(material=>fn({isMesh:true,material}));}}});
const shells=[el(shared),el(shared)], visuals=[el(model)];
const ref={userData:{fkcDisplayRadius:0.2}, scale:{setScalar(value){this.value=value;}}};
const demo={detectorGuides:{material:{}},spots:[ref]};
const root={querySelectorAll(selector){return selector===".model-visual"?visuals:shells;},
  querySelector(){return {components:{"fkc-xray-demo":demo}};}};
let stored='{"room":85,"model":999,"aids":true}';
function load(){
  const F={};
  vm.runInNewContext(src,{window:{FKCVR:F}, AFRAME:{registerComponent(){}},
    localStorage:{getItem:()=>stored,setItem:(_,v)=>{stored=v;}},document:{getElementById:()=>root}});
  return F.Display;
}
const display=load();
display.apply();
assert.deepEqual({...display.profile},{room:85,model:100,aids:true});
assert.equal(shared.color.value,.425);
assert.equal(model.color.value,.4);
assert.equal(demo.detectorGuides.material.opacity,.8);
assert.equal(ref.scale.value,.244);
display.cycle("model"); display.apply();
assert.ok(Math.abs(model.color.value-.46)<1e-10);
assert.equal(unrelated.color.value,.7);
const late={color:new Color(.5)};visuals.push(el(late));display.apply();
assert.equal(late.color.value,.575);
display.toggleOriginal();
assert.equal(shared.color.value,.5);assert.equal(model.color.value,.4);assert.equal(late.color.value,.5);
assert.equal(ref.scale.value,.2);assert.equal(display.aids,false);
assert.deepEqual({...load().profile},{room:85,model:115,aids:true});
display.toggleOriginal();assert.equal(shared.color.value,.425);
display.reset();assert.equal(shared.color.value,.5);assert.equal(model.color.value,.4);