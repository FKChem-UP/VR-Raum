"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const src = fs.readFileSync(path.join(__dirname,"../js/display-settings.js"),"utf8");
class Color {
  constructor(value) { this.value=value; }
  clone() {return new Color(this.value);}
  set(value) {this.value=value;return this;}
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
const stored=new Map([["fkc-display-v1",'{"room":85,"model":999,"aids":true}']]);
function load(app){
  const F={app};
  vm.runInNewContext(src,{window:{FKCVR:F}, AFRAME:{registerComponent(){}},
    localStorage:{getItem:key=>stored.get(key),setItem:(key,v)=>stored.set(key,v)},document:{getElementById:()=>root}});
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
const porcelain={color:new Color(.9),metalness:.55,roughness:.36};
const surface={...el(porcelain),dataset:{fkcWelcomeMaterial:"porcelain"}};
const wall={color:new Color(.8)}, wallSurface={...el(wall),dataset:{fkcWelcomeMaterial:"wall"}};
const light={color:new Color("warm")};
const gallery={querySelectorAll:s=>s.includes("light")?[{getObject3D:()=>light}]:s.includes("finish")?[surface,wallSurface]:[],querySelector:()=>null};
const app={currentId:"welcome"}, comparison=load(app);
// The virtual material stub retains hex colors and scales numerical values only.
Color.prototype.multiplyScalar=function(f){if(typeof this.value==="number")this.value*=f;return this;};
comparison.apply(gallery);
assert.equal(comparison.welcomeLookLabel,"Porzellan-Grün");
assert.equal(porcelain.color.value,"#f8fafb");assert.equal(porcelain.metalness,0);assert.equal(light.color.value,"#fffefd");
assert.equal(wall.color.value,"#9aaea8");
for(const [label,color] of [["Porzellan-Rot","#b19b98"],["Porzellan-Blau","#96a9bb"]]){
  comparison.cycleWelcomeLook();comparison.apply(gallery);
  assert.equal(wall.color.value,color);assert.equal(porcelain.color.value,"#f8fafb");
  assert.equal(load(app).welcomeLookLabel,label);
}
comparison.cycleWelcomeLook();comparison.apply(gallery);
assert.equal(comparison.welcomeLookLabel,"Klassisch · bisherige Gestaltung");
assert.equal(porcelain.color.value,.9);assert.equal(wall.color.value,.8);assert.equal(light.color.value,"warm");
comparison.cycleWelcomeLook();comparison.apply(gallery);
assert.equal(comparison.welcomeLookLabel,"Porzellan-Grün");
comparison.toggleOriginal();comparison.apply(gallery);
assert.equal(porcelain.color.value,.9);assert.equal(porcelain.metalness,.55);assert.equal(light.color.value,"warm");
comparison.toggleOriginal();app.currentId="vorlesung-5";comparison.apply(gallery);
assert.equal(porcelain.color.value,.9);