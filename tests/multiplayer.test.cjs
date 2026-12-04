"use strict";

const {once} = require("node:events");
const assert = require("node:assert/strict");
const {setTimeout: wait} = require("node:timers/promises");
const {createServer} = require("../server/multiplayer.cjs");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const vm = require("node:vm");
const AvatarProfile = require("../js/avatar-profile.js");

async function testClientOptIn() {
  let inVR = false;
  const el = {is: () => inVR, addEventListener() {}};
  const ui = new Map();
  const requests = [];
  let gateCode=null;
  let vrStarts=0;
  const F = {app: {currentId: "welcome"}, AvatarProfile, BrowserVR:{start(){vrStarts++;}}};
  ui.set("multiplayer-name", {value: "  Laborfuchs  ", addEventListener() {}});
  for (const [key, values] of Object.entries(AvatarProfile.choices)) {
    ui.set("multiplayer-" + key, {value: values[0], options: values.map(value => ({value})), addEventListener() {}});
  }
  let component;
  vm.runInNewContext(readFileSync(join(__dirname, "../js/multiplayer.js"), "utf8"), {
    window: {FKCVR: F, FKCRoomAccess:{code:()=>gateCode}, location: {search: "?multiplayer=https%3A%2F%2Fexample.test"}},
    URL, URLSearchParams, AbortController, setTimeout, clearTimeout, setInterval: () => 1,
    async fetch(url, options) {
      const body = JSON.parse(options.body);
      requests.push({url: String(url), body});
      if (String(url).endsWith("/access")) return body.code === "test-code"&&!body.leaderCode
        ? {ok: true, json: async () => ({accessToken: "test-session"})} : {ok: false, status: 401};
      if (String(url).endsWith("/presence")) return {ok: true,
        json: async () => ({token: "peer-token", self: "self", models: [], peers: []})};
      return {ok: true, json: async () => ({available: AvatarProfile.available([{form: "classic"}])})};
    }, document: {getElementById(id) {
      if (!ui.has(id)) ui.set(id, {addEventListener() {}});
      return ui.get(id);
    }},
    AFRAME: {THREE: {Vector3: class {}, Quaternion: class {}}, registerComponent(_name, definition) { component = definition; }}
  });
  const client = {...component, el};
  client.init();
  assert.equal(client.urlInput.value, "https://example.test");
  assert.equal(client.endpoint, undefined, "URL-Parameter ist keine Einwilligung zum Beitritt");
  client.tick(0);
  assert.equal(requests.length, 0, "Kein Zugriff vor Codeprüfung");
  client.codeInput.value = "";
  await client.toggle();
  assert.match(client.status.textContent, /freischalten/);
  gateCode="test-code";
  client.codeInput.value = "falsch";
  await client.toggle();
  assert.equal(client.accessToken, undefined);
  assert.match(client.status.textContent, /falsch/);
  assert.equal(client.button.disabled, false);
  let previews = 0;
  client.drawPreview = () => { previews++; };
  for (let i = 0; i < 20; i++) {
    const before = client.readProfile();
    client.roll();
    const after = client.readProfile();
    assert.notDeepEqual(after, before, "Erneutes Würfeln zeigt eine andere Kombination");
    assert.ok(after.name.startsWith(AvatarProfile.animals[after.form]+" · "));
  }
  assert.equal(previews, 20);
  client.inputs.form.value = "classic";
  client.inputs.name.value="  Laborfuchs  ";
  client.codeInput.value = "";
  const pending = client.toggle();
  assert.equal(client.button.disabled, true);
  await client.toggle(); // Doppelklick startet keine zweite Prüfung.
  await pending;
  assert.equal(vrStarts,1,"Erst nach bestätigtem Beitritt einmal VR starten");
  assert.equal(client.accessToken, "test-session");
  assert.equal(client.codeInput.value, "");
  assert.deepEqual(requests.at(-1).body, {room: "welcome", accessToken: "test-session"});
  assert.equal(requests.filter(r => r.url.endsWith("/access")).length, 2);
  assert.deepEqual(requests.filter(r=>r.url.endsWith("/access")).map(r=>r.body),
    [{code:"test-code",leaderCode:"falsch"},{code:"test-code"}]);
  assert.ok(!requests.some(r => r.url.endsWith("/presence")), "Keine Präsenzübertragung vor VR");
  assert.equal(client.inputs.form.value, "slim");
  assert.match(client.availability.textContent, /ersetzt/);
  assert.match(client.status.textContent, /Zugang bestätigt/);
  assert.equal(client.inputs.form.disabled, true);
  inVR = true;
  assert.equal(client.endpoint, "https://example.test/presence");
  assert.equal(client.profile.name, "Laborfuchs");
  client.room = "welcome";
  const model = {id: "welcome-model-10", modelReady: true, fkcVariantId: "co-complex",
    fkcVariants: [{id: "co-complex"}, {id: "co-coordination"}]};
  ui.set(model.id, model);
  const switches = [];
  F.switchVariant = (...args) => switches.push(args);
  assert.equal(client.requestVariant(model, "co-coordination"), true);
  const variants = {self: "a", models: [{model: model.id, variant: "co-coordination"}]};
  client.receiveModels(variants);
  assert.equal(switches.length, 0, "Nicht vor Bestätigung der ausstehenden Wahl anwenden");
  client.variantRequests.clear();
  client.receiveModels(variants);
  client.receiveModels(variants);
  assert.deepEqual(switches, [[model, "co-coordination", true]], "Empfang startet genau einen lokalen Ladevorgang");
  client.request = new AbortController();
  await client.update({room: "welcome"}, client.request);
  assert.match(client.status.textContent, /Multiplayer erfolgreich betreten/);
  assert.equal(requests.at(-1).body.accessToken, "test-session");
  F.Tutorial = {active: true};
  F.getRig = () => null;
  client.tick(1);
  assert.equal(client.room, null, "Ohne gültiges XR-Tracking wird keine Pose übertragen");
  client.exit();
  assert.equal(client.endpoint, null);
  assert.equal(client.accessToken, null);
  assert.equal(client.inputs.form.disabled, false);
  assert.equal(requests.at(-1).body.endSession, true);
  assert.equal(client.status.textContent, "Einzelmodus");
  client.enterSingle();
  assert.equal(vrStarts,2,"Einzelzutritt startet VR ohne Anmeldung");
}

async function test() {
  await testClientOptIn();
  const origin = "https://example.test";
  const code = "test-code";
  assert.throws(() => createServer(origin), /FKC_ACCESS_CODE/);
  const server = createServer(origin, code, "test-leader-code").listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const url = `http://127.0.0.1:${server.address().port}/presence`;
    const state = {room: "welcome", head: [0, 1.6, 6, 0, 0, 0, 1], left: null, right: null};
    const post = (data, from = origin, route = "presence") => fetch(url.replace(/presence$/, route), {method: "POST",
      headers: {Origin: from, "Content-Type": "application/json"}, body: JSON.stringify(data)});
    const getAccess = async () => {
      const response = await post({code}, origin, "access");
      assert.equal(response.status, 200);
      return (await response.json()).accessToken;
    };
    const clients = new Map();
    const ok = async data => {
      const accessToken = data.token ? clients.get(data.token) : await getAccess();
      const response = await post({...data, accessToken, endSession: data.leave});
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("Access-Control-Allow-Origin"), origin);
      const result = await response.json();
      if (result.token) clients.set(result.token, accessToken);
      return result;
    };
    const preflight = await fetch(url, {method: "OPTIONS", headers: {Origin: origin}});
    assert.equal(preflight.status, 204);
    assert.equal((await fetch(url.replace(/presence$/, "health"))).status, 200);
    assert.equal((await post(state, "https://other.test")).status, 403);
    assert.equal((await post({code}, "https://other.test", "access")).status, 403);
    assert.equal((await post({}, origin, "access")).status, 401);
    assert.equal((await post({code: code.toUpperCase()}, origin, "access")).status, 401);
    assert.equal((await post(state)).status, 401);
    assert.equal((await post({...state, accessToken: "unbekannt"})).status, 401);
    assert.equal((await post({room: "welcome"}, origin, "availability")).status, 401);
    const accessToken = await getAccess();
    assert.equal((await post({...state, accessToken, head: [0, 0, 0, 0, 0, 0, 0]})).status, 400);
    assert.equal((await post({...state, accessToken, hands: "true"})).status, 400);
    assert.equal((await post({...state, accessToken, pointing: [0, 1, 6, 26, 1, 6]})).status, 400);
    const firstProfile = {form: "classic", color: "#ac406c", style: "hat"};
    const a = await ok({...state, profile: firstProfile});
    assert.equal((await post({...state, token: a.token, accessToken})).status, 403);
    const availability = await post({room: "welcome", accessToken}, origin, "availability");
    const {available} = await availability.json();
    for (const key of Object.keys(firstProfile)) assert.ok(!available[key].includes(firstProfile[key]));
    for (const key of Object.keys(firstProfile)) assert.equal((await post({...state, accessToken, profile: {[key]: firstProfile[key]}})).status, 409);
    const profile = {name: "Laborfuchs", form: "slim", color: "#31749b", style: "monocle"};
    const pointing = [1, 1.2, 6, 0, 1.4, 4];
    const ink = [
      {id:1,kind:"line",color:"#ee5151",opacity:0.35,points:[1,2,3,1.1,2,3],radius:0.004},
      {id:2,kind:"atom",color:"#ffcc33",opacity:1,model:"welcome-model-10",variant:"co-complex",key:"co-heavy-1"}
    ];
    const annotations = [{model: "welcome-model-10", variant: "co-complex", mode: "pin", atoms: ["co-heavy-1"]},
      {model: "welcome-model-10", variant: "co-complex", mode: "angle", atoms: ["co-heavy-2", "co-heavy-1", "co-heavy-3"]}];
    const b = await ok({...state, head: [1, 1.6, 6, 0, 0, 0, 1], hands: true, pointing,
      ink:[...ink,{...ink[0],id:3,points:[9999,0,0]},{...ink[1],id:4,model:"team-a-model-1"}],
      annotations: [...annotations, {...annotations[0], model: "team-a-model-1"}], profile: {...profile, gender: "w", name: "  Laborfuchs\u202e "}});
    assert.deepEqual(a.peers, []);
    assert.equal(b.peers.length, 1);
    assert.equal(b.peers[0].token, undefined);
    assert.equal(b.peers[0].accessToken, undefined);
    assert.deepEqual(b.peers[0].head, state.head);
    assert.equal(b.peers[0].hands, false, "Ältere Clients behalten Controller");
    assert.equal(b.peers[0].pointing, null);
    const otherRoom = await ok({...state, room: "team-a", profile});
    assert.deepEqual(otherRoom.peers, []);
    assert.equal((await post({code:"falsch",leaderCode:"test-leader-code"},origin,"access")).status,401);
    assert.equal((await post({code,leaderCode:"falsch"},origin,"access")).status,401);
    const viewerLogin = await (await post({code,leaderCode:"test-leader-code"},origin,"access")).json();
    assert.equal(viewerLogin.leader,true);
    const viewer = viewerLogin.accessToken;
    const studentView = follow=>post({accessToken,follow},origin,"spectate").then(r=>r.json());
    assert.deepEqual((await studentView(a.self)).roster,[]);
    assert.equal((await studentView(a.self)).room,null);
    assert.equal((await post({accessToken,action:"laser",enabled:true},origin,"lead")).status,403);
    assert.equal((await post({follow:a.self},origin,"spectate")).status,401);
    assert.equal((await post({accessToken:viewer},"https://other.test","spectate")).status,403);
    const watching = async follow => (await post({accessToken:viewer,follow,token:a.token,leave:true},origin,"spectate")).json();
    const roster = await watching();
    assert.equal(roster.roster.length,3);assert.deepEqual(roster.peers,[]);
    assert.equal(roster.token,undefined);assert.ok(roster.roster.every(p=>!p.head&&!p.accessToken));
    const fromA = await watching(a.self);
    assert.equal(fromA.room,"welcome");assert.equal(fromA.peers.length,2);
    assert.deepEqual(fromA.peers.find(p=>p.id===a.self).head,state.head);
    const fromOther = await watching(otherRoom.self);
    assert.equal(fromOther.room,"team-a");assert.equal(fromOther.peers[0].id,otherRoom.self);
    assert.deepEqual((await watching("gone")).peers,[]);
    const image="data:image/jpeg;base64,AAAA";
    const panel={pose:state.head,image,scale:1.15};
    const webpPanel={...panel,image:"data:image/webp;base64,AAAA"};
    const viewerRay=[0,1.5,4,0,1.5,2];
    await wait(80);
    const learning=await ok({...state,token:b.token,handMenu:webpPanel,viewerRay,
      tutorial:{phase:"bragg",board:panel,text:{title:"Aufgabe",summary:"x".repeat(490)},bragg:{source:"mo",angle:21,time:2}}});
    assert.equal(learning.self,b.self);assert.deepEqual(learning.peers,[]);
    const followed=await watching(b.self);
    assert.equal(followed.roster.find(p=>p.id===b.self).tutorial,true);
    const learner=followed.peers.find(p=>p.id===b.self);
    assert.deepEqual(learner.handMenu,webpPanel);assert.deepEqual(learner.pointing,viewerRay);
    assert.equal(learner.tutorial.phase,"bragg");assert.deepEqual(learner.tutorial.board,panel);
    assert.equal(learner.tutorial.text,undefined,"Keine zusätzliche Aufgabenzeile im Zuschauerprotokoll");
    assert.ok(!(await watching(a.self)).peers.some(p=>p.id===b.self));
    const lead = async (action,extra)=>{
      const response=await post({accessToken:viewer,action,...extra},origin,"lead");
      assert.equal(response.status,200);return response.json();
    };
    for(const action of ["hideStudents","laser","paint"])await lead(action,{enabled:true});
    await lead("gather",{room:"vorlesung-5"});
    const stillLearning=await watching(b.self);
    assert.equal(stillLearning.peers.find(p=>p.id===b.self).pointing,null);
    await wait(80);
    const summoned=await ok({...state,token:a.token,profile:{name:"Eric"},viewerRay,ink});
    assert.equal(summoned.leader,false);assert.deepEqual(summoned.peers,[]);assert.equal(summoned.summon.room,"vorlesung-5");
    assert.ok((await watching(a.self)).peers.some(p=>p.id===a.self));
    await wait(80);
    const protectedTutorial=await ok({...state,token:b.token,tutorial:{phase:"training"}});
    assert.equal(protectedTutorial.summon,null);
    const teacher=await (await post({...state,accessToken:viewer,profile:{name:"Eric",form:"tall",color:"#397d51",style:"cape"}})).json();
    assert.equal(teacher.leader,true);
    assert.deepEqual((await studentView(teacher.self)).roster.map(p=>p.id),[teacher.self]);
    assert.deepEqual((await studentView(teacher.self)).peers.map(p=>p.id),[teacher.self]);
    await post({accessToken:viewer,token:teacher.token,leave:true});
    for(const action of ["hideStudents","laser","paint"])await lead(action,{enabled:false});
    await wait(80);
    await ok({...state,token:b.token,handMenu:{pose:state.head,image:"data:text/html,not-an-image"},
      tutorial:{phase:"unknown"},head:[1,1.6,6,0,0,0,1],hands:true,pointing,annotations,ink});
    assert.equal((await watching(b.self)).peers.find(p=>p.id===b.self).handMenu,null);
    await wait(80);
    const update = await ok({...state, token: a.token});
    assert.equal(update.token, a.token);
    assert.equal(update.peers[0].head[0], 1);
    assert.equal(update.peers[0].hands, true);
    assert.deepEqual(update.peers[0].pointing, pointing);
    assert.deepEqual(update.peers[0].annotations, annotations);
    assert.deepEqual(update.peers[0].ink, ink, "Raumstrich und Modellmarkierung erreichen zweiten Teilnehmer");
    await ok({...state, token: b.token, pointing: null, annotations: []});
    await wait(80);
    const cleared = (await ok({...state, token: a.token})).peers[0];
    assert.equal(cleared.pointing, null);
    assert.deepEqual(cleared.annotations, []);
    assert.deepEqual(cleared.ink, [], "Gelöschte Zeichnungen werden nicht weiter angezeigt");
    assert.deepEqual(update.peers[0].profile, profile);
    assert.deepEqual(FallbackProfile(), {name: "x".repeat(24), color: "", form: "", style: ""});
    await wait(80);
    const moved = await ok({...state, room: "welcome", token: otherRoom.token, profile});
    for (const key of Object.keys(firstProfile)) {
      assert.notEqual(moved.profile[key], profile[key]);
      assert.notEqual(moved.profile[key], firstProfile[key]);
    }
    await ok({token: moved.token, leave: true});
    await ok({token: b.token, leave: true});
    assert.equal((await post({...state, accessToken: clients.get(b.token)})).status, 401);
    await wait(80);
    const model = "welcome-model-10";
    const transform = [0, 1.48, 4, 0, 0, 0, 1, 0, 0, 0, 1, 1];
    const movedTransform = [1, 1.7, 4, 0, 0, 0, 1, 0, 0.6, 0, 0.8, 1.5];
    const command = (action, t = transform, name = model) => ({action, model: name, transform: t});
    const after = await ok({...state, token: a.token, modelCommand: command("grab")});
    assert.deepEqual(after.peers, []);
    assert.equal(after.models[0].owner, after.self);
    const second = await ok({...state, profile, modelCommand: command("grab", movedTransform)});
    assert.equal(second.models[0].owner, after.self, "Ein zweiter Grip übernimmt nicht");
    assert.deepEqual(second.models[0].transform, transform);
    await wait(80);
    const movedModel = await ok({...state, token: a.token, modelCommand: command("move", movedTransform)});
    assert.deepEqual(movedModel.models[0].transform, movedTransform);
    const rejectedMove = await ok({...state, token: second.token, modelCommand: command("move")});
    assert.deepEqual(rejectedMove.models[0].transform, movedTransform, "Nur der Besitzer kann bewegen");
    await wait(80);
    const invalid = await ok({...state, token: a.token, modelCommand: command("move", [...movedTransform.slice(0, 11), -1])});
    assert.deepEqual(invalid.models[0].transform, movedTransform);
    await wait(80);
    const released = await ok({...state, token: a.token, modelCommand: command("release", movedTransform)});
    assert.equal(released.models[0].owner, null);
    const handedOver = await ok({...state, token: second.token, modelCommand: command("grab")});
    assert.equal(handedOver.models[0].owner, second.self);
    assert.deepEqual(handedOver.models[0].transform, movedTransform, "Neuer Grip übernimmt aktuelle Position");
    await ok({token: second.token, leave: true});
    await wait(80);
    assert.equal((await ok({...state, token: a.token})).models[0].owner, null);
    assert.deepEqual((await ok({...state, room: "team-b"})).models, [], "Räume teilen keine Modelle");
    await wait(80);
    const variantCommand = {model, variant: "co-coordination"};
    const changed = await ok({...state, token: a.token, variantCommand});
    assert.equal(changed.models[0].variant, "co-coordination");
    assert.deepEqual(changed.models[0].transform, movedTransform, "Ansicht ändert nicht die Modellpose");
    const newcomer = await ok({...state, profile});
    assert.equal(newcomer.models[0].variant, "co-coordination", "Späterer Beitritt übernimmt die Ansicht");
    await wait(80);
    const unauthorizedVariant = await ok({...state, token: newcomer.token,
      variantCommand: {model, variant: "c60-cif"}});
    assert.equal(unauthorizedVariant.models[0].variant, "co-coordination");
    await wait(80);
    const activeGrip = await ok({...state, token: a.token, modelCommand: command("grab")});
    assert.equal(activeGrip.models[0].owner, a.self);
    const held = await ok({...state, token: newcomer.token, variantCommand: {model, variant: "co-cell"}});
    assert.equal(held.models[0].variant, "co-coordination", "Fremder Grip sperrt Ansichtswechsel");
    for (let i = 0; i < 16; i++) assert.equal((await post({code: "falsch"}, origin, "access")).status, 401);
    assert.equal((await post({code}, origin, "access")).status, 429);
    console.log("Multiplayer: echter lokaler HTTP-Test für Zutritt, Datenübertragung, Raumtrennung und Austritt bestanden.");
  } finally { server.close(); }
}

function FallbackProfile() {
  return require("../js/avatar-profile.js").normalize({name: "x".repeat(30), gender: "other", color: "red", style: "unknown"});
}

test().catch(error => { console.error(error); process.exitCode = 1; });