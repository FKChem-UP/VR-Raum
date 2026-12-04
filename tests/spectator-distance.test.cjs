"use strict";
const assert=require("node:assert/strict"), fs=require("node:fs"), path=require("node:path"), vm=require("node:vm");
let component;
const elements=new Map();
class Vector {
  set(...values){this.values=values;return this;}
  fromArray(values){return this.set(...values.slice(0,3));}
  applyQuaternion(q){return q.yaw180?this.set(-this.values[0],this.values[1],-this.values[2]):this;}
  add(v){return this.set(...this.values.map((x,i)=>x+v.values[i]));}
}
vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../js/spectator.js"),"utf8"), {
  window:{FKCVR:{}},
  document:{getElementById(id){if(!elements.has(id))elements.set(id,{addEventListener(){}});return elements.get(id);}},
  AFRAME:{THREE:{Vector3:Vector,Quaternion:class {fromArray(p,i){this.yaw180=p[i+1]===1;return this;}}},
    registerComponent(_name,def){component=def;}}
});
const view={...component,el:{components:{},addEventListener(){}}};
view.init();view.token="test";view.pose=[1,1.6,3,0,0,0,1];view.next=Infinity;
let position;
view.camera={object3D:{position:{lerp(p){position=p.values;}},quaternion:{slerp(){}}}};
for(const distance of [.57,1,1.5,2.2,0,.20,.38,.57]){
  view.tick(200,16);
  assert.equal(position[2],3+distance);
  assert.equal(view.view.textContent,`Kameraabstand: ${distance.toFixed(2).replace(".",",")} m`);
  view.onView();assert.equal(view.snap,true);
}
view.pose=[1,1.6,3,0,1,0,0];view.tick(200,16);
assert.equal(position[2],3-1,"Der Abstand folgt der Blickrichtung, nicht der Welt-Z-Achse");