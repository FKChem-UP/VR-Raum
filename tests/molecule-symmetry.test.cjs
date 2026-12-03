"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const F = {};
const entities = [];
F.create = (_tag, attrs, parent) => {
  const el = {attrs,parent,dataset:{},setAttribute(name,value){this[name]=value;}};
  entities.push(el); return el;
};
let component;
vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../js/molecule-symmetry.js"),"utf8"),{
  window:{FKCVR:F}, AFRAME:{THREE:{},registerComponent(_id,spec){component=spec;}}
});
const {models,lessons,views,transform,evaluate,fromProjection,fromAtoms,mount,activate} = F.MoleculeSymmetry;
for(const lesson of Object.values(lessons)) for(const task of lesson.tasks){
  const result=evaluate(models[lesson.model].atoms,task.solution,1e-7);
  assert.equal(result.valid,task.goal!=="reject",task.title);
}
const water=models.water.atoms, trace=fromProjection("trace",views[0],[0,-0.5],[0,0.8]);
assert.deepEqual(Array.from(evaluate(water,trace).mapping),[0,2,1]);
assert.equal(fromProjection("trace",views[0],[0,0],[0,0]),null);
const plane=fromAtoms("plane",water.map(a=>a.p));
assert.deepEqual(Array.from(evaluate(water,plane).mapping),[0,1,2]);
assert.equal(fromAtoms("plane",[[0,0,0],[0,1,0],[0,2,0]]),null);
const counted=lessons[2].tasks[0];
const mappings=models.bf.atoms.slice(1).map(({p})=>evaluate(models.bf.atoms,
  fromProjection(counted.tool,views[0],[0,0],p.slice(0,2))).mapping.join(","));
assert.equal(new Set(mappings).size,3);
const ammonia=models.ammonia.atoms;
assert.equal(evaluate(ammonia,fromProjection("normal",views[0],[0,0],null,4)).valid,false);
assert.equal(evaluate(ammonia,fromProjection("normal",views[0],[0,0],null,3)).valid,true);
const xe=lessons[0].tasks.map(task=>evaluate(models.xenon.atoms,task.solution).mapping[1]);
assert.notEqual(xe[0],xe[1]);
const benzene=models.benzene.atoms;
const center=fromAtoms("center",benzene.filter(a=>a.element==="C").map(a=>a.p));
assert.ok(Math.hypot(...center.p)<1e-10);
assert.equal(evaluate(benzene,center).valid,true);
assert.notEqual(evaluate(benzene,center).mapping[0],0);
const halfway=transform(benzene[0].p,center,0.5);
assert.ok(Math.hypot(...halfway)<1e-10);
const clash=evaluate([0,0.1,0.5].map(x=>({element:"C",p:[x,0,0]})),
  {type:"inversion",p:[0.25,0,0]},0.25);
assert.equal(clash.valid,false,"Zwei Abbilder dürfen nicht denselben Zielplatz belegen");
assert.equal(evaluate([{element:"H",p:[-1,0,0]},{element:"F",p:[1,0,0]}],{type:"inversion",p:[0,0,0]}).valid,false);

const config={id:"vorlesung-4",posterWidth:4.8,posterHeight:2.7};
assert.equal(mount({}, {},0,{}, {id:"vorlesung-5"}),false);
assert.equal(mount({}, {},7,{},config),false);
const frame={},parent={};
assert.equal(mount(frame,parent,8,{model:{x:1,y:2,z:3},rotation:"0 0 0"},config),true);
assert.equal(entities[0].parent,parent);assert.equal(entities[0].dataset.symmetryModel,"8");
assert.equal(entities[1].parent,frame);assert.equal(entities[1]["fkc-molecule-symmetry"].station,8);
const draft={...component,task:lessons[8].tasks[0],model:models.benzene,picks:[],draw(){},update(){}};
const target={el:{fkcSymmetry:draft},mesh:{userData:{symmetryAtom:0}}};
assert.ok(activate(target,100));assert.ok(activate(target,105));
assert.deepEqual(draft.picks,[0]);
for(let i=1;i<6;i++)draft.atom(i);
assert.equal(evaluate(benzene,draft.op).valid,true);
draft.atom(6);assert.equal(draft.picks.length,6);
console.log("Molekülsymmetrie: Zuordnung, Konstruktionen, Musterlösungen und Stationseinbindung geprüft.");