"use strict";
const assert=require("node:assert/strict"), fs=require("node:fs"), path=require("node:path"), vm=require("node:vm");
const F={app:{currentId:"welcome"},getScene:()=>({})};
const document={hidden:false};
let audio,t=0,component;
class Audio {
  constructor(){audio=this;this.paused=true;this.events={};this.plays=0;}
  addEventListener(name,fn){this.events[name]=fn;}
  play(){this.plays++;this.paused=false;return Promise.resolve();}
  pause(){this.paused=true;}
}
vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../js/room-music.js"),"utf8"),{
  window:{FKCVR:F},document,Audio,performance:{now:()=>t},AFRAME:{registerComponent(_name,c){component=c;}}
});
async function test(){
  const tick=()=>{t+=250;component.tick(t);};
  tick();assert.equal(audio,undefined);
  assert.equal(F.RoomMusic.label,"Aus");
  F.RoomMusic.toggle();assert.equal(F.RoomMusic.label,"Ein");assert.equal(audio.volume,.15);assert.equal(audio.preload,"none");
  await new Promise(setImmediate);
  F.Tutorial={active:true};tick();assert.equal(audio.paused,true);
  F.Tutorial.active=false;F.app.currentId="vorlesung-5";tick();assert.equal(audio.paused,true);
  F.app.currentId="welcome";tick();assert.equal(audio.plays,2);
  await new Promise(setImmediate);
  audio.paused=true;audio.events.ended();tick();assert.equal(audio.plays,2);
  t+=18000;tick();assert.equal(audio.plays,3);
  F.RoomMusic.toggle();assert.equal(audio.paused,true);assert.equal(F.RoomMusic.label,"Aus");
}
test().catch(e=>{console.error(e);process.exitCode=1;});