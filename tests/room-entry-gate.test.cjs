"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const {webcrypto} = require("node:crypto");
const source = fs.readFileSync(path.join(__dirname,"../js/room-entry-gate.js"),"utf8");
function page(storage) {
  let submit, forget, reloaded=0, unlocked = 0;
  const elements = {"room-access": {}, "room-access-password": {value:"",focus(){}}, "room-access-status": {},
    "room-access-form": {addEventListener(event,fn){assert.equal(event,"submit");submit=fn;}},
    "room-access-remember":{checked:false}, "room-access-forget":{addEventListener(_event,fn){forget=fn;}},
    panel:{scrollTop:250}, "single-entry":{focus(options){this.noScroll=options.preventScroll;}}};
  const classes = new Set(["fkc-entry-locked"]);
  const window={location:{reload(){reloaded++;}}};
  vm.runInNewContext(source,{window,crypto:webcrypto,TextEncoder,Event,localStorage:storage,document:{
    documentElement:{classList:{remove:value=>classes.delete(value)}},getElementById:id=>elements[id],
    dispatchEvent(event){assert.equal(event.type,"fkc-entry-unlocked");unlocked++;}
  }});
  return {classes,elements,code:window.FKCRoomAccess.code,get unlocked(){return unlocked;},forget(){forget();return reloaded;},async enter(value){
    elements["room-access-password"].value=value;await submit({preventDefault(){}});
  }};
}
async function test(){
  const values = new Map();
  const storage = {getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  const first=page(storage);
  await first.enter("falsch");
  assert.ok(first.classes.has("fkc-entry-locked"));assert.equal(first.unlocked,0);assert.equal(values.size,0);
  await first.enter("golm");
  assert.ok(!first.classes.has("fkc-entry-locked"));assert.equal(first.unlocked,1);
  assert.equal(first.elements.panel.scrollTop,0);
  assert.equal(first.elements["single-entry"].noScroll,true);
  assert.equal(first.elements["room-access-password"].value,"");
  assert.equal(first.code(),"golm");assert.equal(values.size,0);
  assert.equal(page(storage).unlocked,0);
  assert.equal(page({getItem:()=>null}).unlocked,0);
  const remembered=page(storage);
  remembered.elements["room-access-remember"].checked=true;
  await remembered.enter("golm");
  assert.deepEqual(JSON.parse(values.get("fkc-remembered-room-v1")),{code:"golm"});
  const reopened=page(storage);
  for(let i=0;i<20&&!reopened.unlocked;i++)await new Promise(r=>setTimeout(r,10));
  assert.equal(reopened.unlocked,1);assert.equal(reopened.code(),"golm");
  assert.equal(reopened.forget(),1);assert.equal(values.size,0);
  values.set("fkc-remembered-room-v1",JSON.stringify({code:"golm",expires:Date.now()-1000}));
  const legacy=page(storage);
  for(let i=0;i<20&&!legacy.unlocked;i++)await new Promise(r=>setTimeout(r,10));
  assert.equal(legacy.unlocked,1,"Ein früher gespeicherter Zugang bleibt gültig");
}
test().catch(error=>{console.error(error);process.exitCode=1;});