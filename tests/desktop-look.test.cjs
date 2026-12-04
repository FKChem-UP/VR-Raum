"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const events={};
const look={yawObject:{rotation:{y:0}},pitchObject:{rotation:{x:0}}};
const canvas={addEventListener(name,fn){events[name]=fn;}};
const scene={canvas,is:()=>false,addEventListener(){},components:{}};
const F={getScene:()=>scene};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../js/app.js"),"utf8"),{
  window:{FKCVR:F},document:{getElementById:()=>({components:{"look-controls":look}})},
  AFRAME:{THREE:{Raycaster:class{},Vector2:class{}},registerComponent(){}}
});
F.app.scene=scene;F.app.bindDesktopPicking();
const fire=(name,props={})=>events[name]({pointerId:1,pointerType:"mouse",button:0,buttons:1,clientX:0,clientY:0,...props});
fire("pointermove",{clientX:80,buttons:0});assert.equal(look.yawObject.rotation.y,0);
fire("pointerdown",{button:2,buttons:2});fire("pointermove",{clientX:80,buttons:2});assert.equal(look.yawObject.rotation.y,0);
fire("pointerdown");fire("pointermove",{clientX:4});assert.equal(look.yawObject.rotation.y,0);
fire("pointermove",{clientX:20,clientY:10000});assert.equal(look.yawObject.rotation.y,-.04);
assert.equal(look.pitchObject.rotation.x,-Math.PI/2);
fire("pointermove",{clientX:50,buttons:0});assert.equal(look.yawObject.rotation.y,-.04);
fire("pointerup",{buttons:0}); // A drag must not reach the picking path.
fire("pointermove",{clientX:80});assert.equal(look.yawObject.rotation.y,-.04);
fire("pointerdown");fire("pointercancel");fire("pointermove",{clientX:80});assert.equal(look.yawObject.rotation.y,-.04);