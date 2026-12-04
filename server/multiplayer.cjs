"use strict";

const http = require("node:http");
const {createHash, randomUUID, timingSafeEqual} = require("node:crypto");
const {normalize, available, choices} = require("../js/avatar-profile.js");
const {sharedModels} = require("./shared-models.cjs");
const {normalize: annotations} = require("../js/shared-annotations.js");
const {normalize: ink} = require("../js/shared-ink.js");
const validRoom = room => typeof room === "string" && /^(welcome|vorlesung-[1-8]|team-[ab])$/.test(room);

const digest = value => createHash("sha256").update(value).digest();
const accessLifetime = 2 * 60 * 60 * 1000;
const attemptWindow = 60_000;

function createServer(origin, accessCode, leaderCode) {
  if (typeof accessCode !== "string" || !accessCode.trim() || accessCode.length > 128) {
    throw new Error("FKC_ACCESS_CODE muss einen nichtleeren Multiplayer-Zugangscode (max. 128 Zeichen) enthalten.");
  }
  const expectedCode = digest(accessCode.trim());
  if(leaderCode!==undefined && (typeof leaderCode!=="string"||!leaderCode.trim()||leaderCode.length>128||leaderCode.trim()===accessCode.trim()))
    throw new Error("FKC_LEADER_CODE muss ein eigener, nichtleerer Code (max. 128 Zeichen) sein.");
  const leaderDigest=leaderCode===undefined?null:digest(leaderCode.trim());
  const policy={laser:false,paint:false,hideStudents:false};
  let gather=null;
  const sessions = new Map();
  let failedAttempts = 0, resetAttemptsAt = 0;
  const peers = new Map();
  const updateModels = sharedModels();
  const reply = (res, status, data) => {
    res.writeHead(status, {"Content-Type": "application/json", "Cache-Control": "no-store"});
    res.end(JSON.stringify(data));
  };
  const pose = value => Array.isArray(value) && value.length === 7 && value.every(Number.isFinite) &&
    value.slice(0, 3).every(n => Math.abs(n) <= 100) && Math.abs(Math.hypot(...value.slice(3)) - 1) < 0.01;
  const ray = value => Array.isArray(value) && value.length === 6 &&
    value.every(n => Number.isFinite(n) && Math.abs(n) <= 100) &&
    Math.hypot(value[3] - value[0], value[4] - value[1], value[5] - value[2]) <= 25.01;
  const publicPeer = ({id, head, left, right, hands, profile, pointing, annotations, ink, leader}) =>
    ({id, head, left, right, hands, profile, leader, pointing:policy.laser&&!leader?null:pointing, annotations, ink});
  const phases = ["question","training","structure-practice","bragg","mirror"];
  const panel = value => value && pose(value.pose) && typeof value.image === "string" && value.image.length <= 7600 &&
    /^data:image\/(?:jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value.image) ? {pose:value.pose,image:value.image,
      scale:Number.isFinite(value.scale)?Math.max(.75,Math.min(1.25,value.scale)):1} : null;
  function tutorial(value) {
    if (!value || !phases.includes(value.phase)) return null;
    const b=value.bragg;
    return {phase:value.phase, board:panel(value.board), drawing:panel(value.drawing),
      model:pose(value.model)?value.model:null, scale:Number.isFinite(value.scale)?Math.min(5,Math.max(.05,value.scale)):1,
      variant:value.variant==="tutorial-coordination"?value.variant:"tutorial-complex", hideH:value.hideH===true,
      bragg:b && ["cu","mo"].includes(b.source) && Number.isFinite(b.angle) && b.angle>=10 && b.angle<=105 &&
        Number.isFinite(b.time) && b.time>=0 && b.time<=7200 ? {source:b.source,angle:b.angle,time:b.time} : null};
  }

  return http.createServer({requestTimeout: 5000, headersTimeout: 5000, maxHeaderSize: 8192}, async (req, res) => {
    if (req.url === "/health" && req.method === "GET") return reply(res, 200, {ok: true});
    if (!["/access", "/presence", "/availability", "/spectate", "/lead"].includes(req.url) || req.headers.origin !== origin) return reply(res, 403, {error: "Nicht zugelassen"});
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    if (req.method === "OPTIONS") {
      res.writeHead(204, {"Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type"});
      return res.end();
    }
    if (req.method !== "POST") return reply(res, 405, {error: "POST erwartet"});
    let body = "", size = 0;
    try {
      for await (const chunk of req) {
        size += chunk.length;
        if (size > (req.url === "/presence" ? 49152 : 12288)) { req.destroy(); return; }
        body += chunk;
      }
      const data = JSON.parse(body);
      if (!data || typeof data !== "object") return reply(res, 400, {error: "Ungültige Nachricht"});
      const now = Date.now();
      for (const [key, session] of sessions) if (session.expires <= now) sessions.delete(key);
      if(![...sessions.values()].some(s=>s.leader)){Object.assign(policy,{laser:false,paint:false,hideStudents:false});gather=null;}
      for (const [key, peer] of peers) {
        if (now - peer.time > 5000 || !sessions.has(peer.accessToken)) peers.delete(key);
      }
      if (req.url === "/access") {
        // Gemeinsames Fehlversuchslimit; keine Abhängigkeit von Proxy-IP-Headern.
        if (now >= resetAttemptsAt) { failedAttempts = 0; resetAttemptsAt = now + attemptWindow; }
        if (failedAttempts >= 20) return reply(res, 429, {error: "Zu viele Codeversuche"});
        const entered=typeof data.code==="string"&&data.code.length<=128?digest(data.code.trim()):null;
        const requestedLead=typeof data.leaderCode==="string"&&data.leaderCode.length>0;
        const leadCandidate=requestedLead&&data.leaderCode.length<=128?digest(data.leaderCode.trim()):null;
        const leader=!!(leadCandidate&&leaderDigest&&timingSafeEqual(leadCandidate,leaderDigest));
        // Legacy clients can still use the separate code directly.
        const legacyLead=!requestedLead&&!!(entered&&leaderDigest&&timingSafeEqual(entered,leaderDigest));
        if (!entered || !legacyLead&&!timingSafeEqual(entered,expectedCode) || requestedLead&&!leader) {
          failedAttempts++;
          return reply(res, 401, {error: "Ungültiger Zugangscode"});
        }
        if (sessions.size >= 128) return reply(res, 503, {error: "Pilot voll"});
        const accessToken = randomUUID();
        sessions.set(accessToken, {expires:now+accessLifetime,leader:leader||legacyLead});
        return reply(res, 200, {accessToken,leader:leader||legacyLead});
      }
      const session=sessions.get(data.accessToken);
      if (!session) return reply(res, 401, {error: "Multiplayer-Zugang fehlt oder ist abgelaufen"});
      const leader=session.leader;
      const canSee=peer=>leader||peer.leader||!policy.hideStudents;
      if(req.url==="/lead"){
        if(!leader)return reply(res,403,{error:"Nur Lehrleitung"});
        if(data.action==="gather"&&validRoom(data.room)){
          gather={id:randomUUID(),room:data.room,until:now+15000,targets:new Set([...peers.values()]
            .filter(p=>!p.leader&&!p.tutorial&&p.room!==data.room).map(p=>p.id))};
        }else if(Object.hasOwn(policy,data.action)&&typeof data.enabled==="boolean")policy[data.action]=data.enabled;
        else return reply(res,400,{error:"Ungültige Leitungsaktion"});
        return reply(res,200,{policy});
      }
      if (req.url === "/spectate") {
        // Read-only: no peer/slot is created, and presence commands are ignored.
        const players = [...peers.values()];
        const targets=players.filter(p=>leader||p.leader);
        const roster = targets.map(({id,room,profile,tutorial,leader}) => ({id,room,name:profile.name,tutorial:Boolean(tutorial),leader}));
        const room = targets.find(peer => peer.id === data.follow)?.room ?? null;
        const nearby = room ? players.filter(peer => canSee(peer)&&peer.room === room && (!peer.tutorial || peer.id===data.follow)).map(peer =>
          peer.id===data.follow ? {...publicPeer(peer), handMenu:peer.handMenu, tutorial:peer.tutorial,
            pointing:policy.laser&&!peer.leader?null:peer.viewerRay || peer.pointing} : publicPeer(peer)) : [];
        return reply(res, 200, {roster, room, peers:nearby, models:updateModels(room,null,null,peers),policy});
      }
      const free = (room, exclude) => available([...peers].filter(([key, peer]) =>
        key !== exclude && peer.room === room).map(([, peer]) => peer.profile));
      if (req.url === "/availability") {
        if (!validRoom(data.room)) return reply(res, 400, {error: "Ungültiger Raum"});
        return reply(res, 200, {available: free(data.room)});
      }
      let token = data.token;
      const prior = peers.get(token);
      if (prior && prior.accessToken !== data.accessToken) return reply(res, 403, {error: "Nicht zugelassen"});
      if (data.leave === true) {
        if (prior) peers.delete(token);
        if (data.endSession === true) {
          sessions.delete(data.accessToken);
          for (const [key, peer] of peers) if (peer.accessToken === data.accessToken) peers.delete(key);
        }
        updateModels(null, null, null, peers);
        return reply(res, 200, {ok: true});
      }
      if (!validRoom(data.room) ||
          !pose(data.head) || ![data.left, data.right].every(p => p === null || pose(p)) ||
          (data.hands !== undefined && typeof data.hands !== "boolean") ||
          (data.pointing != null && !ray(data.pointing))) {
        return reply(res, 400, {error: "Ungültige Raum- oder Positionsdaten"});
      }
      if (!prior) {
        if (peers.size >= 16) return reply(res, 503, {error: "Pilot voll"});
        token = randomUUID();
      } else if (now - prior.time < 60) return reply(res, 429, {error: "Zu viele Aktualisierungen"});
      let profile = prior?.room === data.room ? prior.profile : normalize(data.profile);
      if (prior?.room !== data.room) {
        const options = free(data.room, token);
        for (const key of Object.keys(choices)) {
          if (!options[key].length || (!prior && profile[key] && !options[key].includes(profile[key]))) {
            return reply(res, 409, {error: "Avatarwahl belegt oder Raum voll", available: options});
          }
          if (!options[key].includes(profile[key])) profile[key] = options[key][Math.floor(Math.random() * options[key].length)];
        }
      }
      const self = prior?.id || randomUUID();
      const lesson=tutorial(data.tutorial);
      peers.set(token, {id: self, room: data.room, time: now, accessToken: data.accessToken,leader,
        head: data.head, left: data.left, right: data.right, hands: data.hands === true, profile, pointing: lesson?null:data.pointing ?? null,
        handMenu:panel(data.handMenu), tutorial:lesson, viewerRay:ray(data.viewerRay)?data.viewerRay:null,
        annotations: lesson?[]:annotations(data.annotations, data.room),
        ink: lesson?[]:policy.paint&&!leader?(prior?.room===data.room?prior.ink:[]):ink(data.ink,data.room)});
      const nearby = [...peers].filter(([key, peer]) => canSee(peer)&&!lesson && !peer.tutorial && key !== token && peer.room === data.room)
        .map(([, peer]) => publicPeer(peer));
      const models = updateModels(data.room, self, lesson?null:data.modelCommand, peers, lesson?null:data.variantCommand);
      if(gather && (lesson||data.room===gather.room))gather.targets.delete(self);
      const summon=gather&&gather.until>now&&gather.targets.has(self)?{id:gather.id,room:gather.room}:null;
      reply(res, 200, {token, self, profile, peers: nearby, models,leader,policy,summon});
    } catch {
      if (!res.destroyed) reply(res, 400, {error: "Ungültige Nachricht"});
    }
  });
}

if (require.main === module) {
  const origin = process.env.FKC_ORIGIN;
  if (!origin || !/^https?:\/\/[^/]+$/.test(origin)) throw new Error("FKC_ORIGIN muss die Origin der VR-Seite sein.");
  createServer(origin, process.env.FKC_ACCESS_CODE, process.env.FKC_LEADER_CODE).listen(Number(process.env.PORT || 8787), process.env.FKC_HOST || "127.0.0.1", () => {
    console.log("FKC-Multiplayer-Pilot gestartet (HTTP, für Pico hinter HTTPS betreiben).");
  });
}

module.exports = {createServer};