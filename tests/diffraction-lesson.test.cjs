"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const F={};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../js/diffraction-lesson.js"),"utf8"),{window:{FKCVR:F}});
const {initial,command,actions,sample,scan,angle}=F.DiffractionLesson;
for(let i=0;i<15;i++){
  const s=initial(i);assert.ok(actions(s).length>0);
  assert.ok(Number.isFinite(sample(s).I));
  for(const [id] of actions(s)){ const copy=initial(i);command(copy,id);assert.ok(Number.isFinite(sample(copy).I)); }
}
const pair=initial(2);
assert.ok(sample(pair).I>.999);
command(pair,"half");assert.ok(sample(pair).I<1e-20);
const rotation=initial(6), bragg=sample(rotation);
command(rotation,"turn");const off=sample(rotation);
assert.equal(off.terms.length,bragg.terms.length);
assert.ok(Math.abs(off.theta-bragg.theta)<1e-12);assert.ok(off.I<bragg.I);
command(rotation,"align");assert.ok(sample(rotation).I>.999);
const distance=initial(7), theta=sample(distance).theta;
command(distance,"distance");assert.equal(sample(distance).theta,theta);assert.equal(distance.detector,100);
const layer=initial(8);assert.equal(sample(layer).terms.length,9);
command(layer,"depth");assert.equal(sample(layer).terms.length,27);
const beforeFamily=JSON.stringify(sample(layer).centers);
command(layer,"family");assert.equal(JSON.stringify(sample(layer).centers),beforeFamily);
for(let i=9;i<=12;i++)assert.equal(sample(initial(i)).centers.length,27);
const {wavePoint,crystalView}=F.DiffractionLesson;
const wave=wavePoint([0,0,.2],[1,0,0],.19,.45,.078,.05);
assert.equal(wave[2],.2);assert.ok(Math.abs(wave[1])>.001);
assert.ok(Math.abs(Math.hypot(...crystalView([3,4,5]))-Math.hypot(3,4,5))<1e-10);
const broad=initial(3);broad.ratio=1.1;const wide=sample(broad).I;
command(broad,"repeat");command(broad,"repeat");assert.ok(sample(broad).I<wide);
assert.ok(scan(2).length>scan(1).length&&scan(1).length>scan(0).length);
const crystal=initial(13);const model=sample(crystal);
assert.equal(model.terms.length,81);
for(const atom of ["N","O","Cl"]){const terms=model.terms.filter(x=>x.id===atom);assert.equal(terms.length,27);assert.ok(F.DiffractionLesson.intensity(terms)>.999);}
const basis=initial(14), before=sample(basis);
command(basis,"move");assert.equal(sample(basis).theta,before.theta);assert.notEqual(sample(basis).I,before.I);
assert.ok(Math.abs(angle([1,1,0])-10.6)<.05);
const fit=initial(12);
command(fit,"select");assert.equal(fit.solved[0],false);
for(let i=0;i<4;i++){
  fit.probe=i;fit.answer=[5,6,7,5][i];command(fit,"select");
}
assert.ok(fit.check200&&fit.solved.every(Boolean));
command(fit,"predict");assert.equal(fit.prediction,true);
console.log("Beugungslernweg: 15 Schritte, Interferenz, Detektorgeometrie, Indexierung, Zellvergleich und NOCl-Phasen geprüft.");