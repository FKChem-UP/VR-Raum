"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const {webcrypto} = require("node:crypto");
const source = fs.readFileSync(path.join(__dirname,"../js/room-entry-gate.js"),"utf8");
function page(storage) {
  let submit, unlocked = 0;
  const elements = {"room-access": {}, "room-access-password": {value:"",focus(){}}, "room-access-status": {},
    "room-access-form": {addEventListener(event,fn){assert.equal(event,"submit");submit=fn;}}};
  const classes = new Set(["fkc-entry-locked"]);
  const window={};
  vm.runInNewContext(source,{window,crypto:webcrypto,TextEncoder,Event,sessionStorage:storage,document:{
    documentElement:{classList:{remove:value=>classes.delete(value)}},getElementById:id=>elements[id],
    dispatchEvent(event){assert.equal(event.type,"fkc-entry-unlocked");unlocked++;}
  }});
  return {classes,elements,code:window.FKCRoomAccess.code,get unlocked(){return unlocked;},async enter(value){
    elements["room-access-password"].value=value;await submit({preventDefault(){}});
  }};
}
async function test(){
  const values = new Map();
  const storage = {getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  const first=page(storage);
  await first.enter("falsch");
  assert.ok(first.classes.has("fkc-entry-locked"));assert.equal(first.unlocked,0);assert.equal(values.size,0);
  await first.enter("golm");
  assert.ok(!first.classes.has("fkc-entry-locked"));assert.equal(first.unlocked,1);
  assert.equal(first.elements["room-access-password"].value,"");
  assert.equal(first.code(),"golm");assert.equal(values.size,0);
  assert.equal(page(storage).unlocked,0);
  assert.equal(page({getItem:()=>null}).unlocked,0);
}
test().catch(error=>{console.error(error);process.exitCode=1;});