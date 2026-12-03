"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const F = {Menu: {render() {}}, RoomBuilder: {build() {}}, findHit: () => null};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../js/xray-teaching.js"), "utf8"), {
  window: {FKCVR: F}, AFRAME: {THREE: {}}
});
const components = {};
const el = {isConnected: true, sceneEl: {}, components: {}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../js/xray-demo.js"), "utf8"), {
  window: {FKCVR: F}, document: {getElementById: () => el},
  AFRAME: {THREE: {EdgesGeometry: class { constructor(geometry) { this.source = geometry; } }, Vector3: class {
    constructor(x = 0, y = 0, z = 0) { Object.assign(this, {x, y, z}); }
    copy(v) { Object.assign(this, {x: v.x, y: v.y, z: v.z}); return this; }
    applyQuaternion() { return this; } // Identity orientation for the numerical comparison.
    length() { return Math.hypot(this.x, this.y, this.z); }
    normalize() { const r = this.length(); this.x /= r; this.y /= r; this.z /= r; return this; }
  }, Mesh: class {
    position = {set(...values) { this.values = values; }};
    rotation = {};
    scale = {setScalar() {}};
    userData = {};
  }}, registerComponent(name, spec) { components[name] = spec; }}
});
// Exercise the start of the actual setup, not just scanFrame/info handlers.
const hull = {geometry: {}, position: {}};
const stopBuild = Symbol("hull built and passed to edges geometry");
const tube = {...components["fkc-xray-demo"], material() {},
  box(size) { assert.deepEqual(Array.from(size), [6.5, 2.5, 2.5]); return hull; },
  trackGeometry(edges) { assert.equal(edges.source, hull.geometry); throw stopBuild; }};
assert.throws(() => tube.buildTube(), error => error === stopBuild);
let placed = 0, highlighted = 0;
const markerMesh = {};
const entry = {marker: {children: [markerMesh], visible: true, scale: {setScalar() {}}}};
const demo = {...components["fkc-xray-demo"], el, shown: true, infoPanel: {}, highlight: {},
  findInformationHit() { return result; }, infoLookup: new Map(),
  drawInformation() {}, placeInformation() { placed++; }, updateHighlight() { highlighted++; }};
el.components["fkc-xray-demo"] = demo;
demo.infoMeshes = [];
const vector = {clone() { return this; }, negate() { return this; }, dot() { return -1; }};
const ray = {ray: {direction: vector}};
const target = {};
demo.infoLookup.set(target, entry);
let result = {object: target, point: vector};
const hit = F.findHit(ray, true);
demo.infoLookup.set(markerMesh, entry);
assert.equal(demo.markerFromHit(hit), null);
result = {object: markerMesh, point: vector};
demo.mouseInfo = demo.markerFromHit(F.findHit(ray, true));
assert.equal(demo.mouseInfo, entry);
demo.updateInformation();
assert.equal(demo.infoPanel.visible, false, "Anvisieren allein öffnet die Karte nicht");
assert.equal(highlighted, 1, "Anvisieren markiert den zugehörigen Bereich");
demo.mouseInfo = null;
assert.equal(F.XrayDemo.activate(hit), true);
assert.equal(placed, 1);
assert.equal(demo.infoPanel.visible, true);
result = null;
demo.updateInformation();
assert.equal(demo.infoPanel.visible, true, "Wegsehen schließt die Karte nicht");
assert.equal(highlighted, 2);
F.Menu.opened = true;
demo.updateInformation();
assert.equal(demo.infoPanel.visible, false);
F.Menu.opened = false;
demo.updateInformation();
assert.equal(demo.infoPanel.visible, true);
result = {object: demo.infoPanel, point: vector};
F.XrayDemo.activate(F.findHit(ray, true));
assert.equal(demo.selectedInfo, null);
assert.equal(demo.infoPanel.visible, false, "Klick auf die Karte schließt sie");
assert.equal(F.XrayDemo.activate({}), false);
const point = {key: "2,1,0"}, rayDisplay = {visible: true};
let inspected = null;
Object.assign(demo, {paused:false, reflectionDisplays:[rayDisplay], reflectionParticles:{count:1, visible:true},
  inspector:{show(p){inspected=p;},hide(){inspected=null;}}});
const spotHit = {xrayDemo:demo,xrayInfo:point,mesh:{userData:{reflectionPoint:point}}};
F.XrayDemo.activate(spotHit);
assert.equal(inspected,point); assert.ok(demo.paused); assert.equal(rayDisplay.visible,false);
F.XrayDemo.activate(spotHit);
assert.equal(inspected,null); assert.ok(rayDisplay.visible);
demo.detectorGuides={};demo.detectorLabels={};demo.setAngleGrid(false);
assert.equal(demo.detectorGuides.visible,false);assert.equal(demo.detectorLabels.visible,false);
const {projectDirection, angleGuides, scanFrame, scanModes, reflectionTolerance,
  beamstop, stopEntrance, blockedByBeamstop, detectorSizes, nearestSpot} = F.XrayDemo;
const leftSpot = {position: {x: 0, y: 0}, scale: {x: 0.07}};
const rightSpot = {position: {x: 0.16, y: 0}, scale: {x: 0.07}};
assert.equal(nearestSpot([leftSpot, rightSpot], 0.12, 0.03), rightSpot);
assert.equal(nearestSpot([leftSpot, rightSpot], 0.40, 0), null);
const rayTargetDemo = {...components["fkc-xray-demo"], model: {visible: true},
  el: {object3D: {updateWorldMatrix() {}}}, detector: {worldToLocal(p) { return p; }},
  detectorFace: {visible: true, userData: {}}, spots: [leftSpot, rightSpot]};
rayTargetDemo.infoMeshes = [rayTargetDemo.detectorFace];
const faceRay = {intersectObjects() {
  return [{object: rayTargetDemo.detectorFace, point: {clone: () => ({x: 0.12, y: 0.03})}}];
}};
assert.equal(rayTargetDemo.findInformationHit(faceRay).object, rightSpot);
assert.ok(reflectionTolerance > 0.0035 && reflectionTolerance < 0.01);
assert.ok(beamstop.center + beamstop.length / 2 < 4.7 * 40 / 60 - 0.012,
  "Beamstop steht auch vor der nächstgelegenen Detektorfläche bei 0°");
assert.equal(blockedByBeamstop({x: 0, y: 0, z: 1}), true);
assert.equal(blockedByBeamstop({x: 0, y: 0.04, z: 1}), true);
assert.equal(blockedByBeamstop({x: 0.09, y: 0, z: 1}), false);
assert.equal(stopEntrance, beamstop.center - beamstop.length / 2);
for (const mode of Object.keys(scanModes)) {
  if (mode === "plate") continue;
  const frames = [0, 5, 10, 15, 20].map(time => scanFrame(mode, time));
  assert.equal(new Set(frames.map(frame => frame.omega)).size, mode === "detector" ? 1 : 5);
  assert.equal(new Set(frames.map(frame => frame.detector)).size, mode === "crystal" ? 1 : 5);
  assert.equal(frames.at(-1).detector, mode === "crystal" ? 20 : 0);
  frames.forEach((frame, index) => {
    const end = scanFrame(mode, index * 5 + 3.9);
    if (mode === "rotation") {
      assert.ok(end.omega > frame.omega);
      assert.equal(end.detector, frame.detector, "Drehaufnahme bei festem Detektor");
    } else assert.deepEqual(end, frame, "Schrittaufnahme verändert keine Achsen während der Belichtung");
    const slew = scanFrame(mode, index * 5 + 4.5);
    assert.ok(slew.moving);
    assert.equal(slew.omega === frame.omega, mode === "detector");
    assert.equal(slew.detector === frame.detector, mode === "crystal");
  });
}
for (let t = 0; t <= 30; t += 0.25) {
  const frame = scanFrame("plate", t);
  assert.equal(frame.detector, 0);
  assert.equal(frame.moving, t % 5 > 4);
  if (!frame.moving) assert.equal(frame.omega, scanFrame("plate", Math.floor(t / 5) * 5).omega);
}
assert.notEqual(scanFrame("plate", 0).omega, scanFrame("plate", 5).omega);
const {photonCounts} = F.XrayDemo;
assert.ok(photonCounts.incident.brems > photonCounts.incident.ka + photonCounts.incident.other);
assert.ok(photonCounts.catcher.brems > photonCounts.catcher.ka && photonCounts.catcher.ka > 0);
for (const [key, count] of Object.entries(photonCounts.incident)) {
  assert.equal((photonCounts.catcher[key] || 0) + (photonCounts.sample[key] || 0), count);
}
assert.deepEqual(Array.from(detectorSizes.moving), [2 * 2.8, 2 * 2.3]);
assert.ok(detectorSizes.plate[1] > detectorSizes.moving[1]);
const {projectPlate} = F.XrayDemo;
const rayAt = angle => ({x:Math.sin(angle),y:0,z:Math.cos(angle)});
assert.equal(projectPlate(rayAt(Math.PI/3),4.7,5.6).distance,4.7);
assert.equal(projectPlate(rayAt(Math.PI/3+0.01),4.7,5.6),null);
assert.ok(projectPlate({x:0,y:0.7,z:1},4.7,5.6));
assert.equal(projectPlate({x:0,y:-0.7,z:1},4.7,5.6),null);
const edge = projectDirection(Math.sin(Math.PI / 4), 0, Math.cos(Math.PI / 4), 0, 1, 4.7)[0];
assert.ok(edge > detectorSizes.moving[0] / 2 && edge < detectorSizes.plate[0] / 2);
const v = (x, y, z) => ({x, y, z, dot(other) { return this.x*other.x + this.y*other.y + this.z*other.z; },
  clone() { return v(this.x, this.y, this.z); }, copy(other) { Object.assign(this, other); return this; },
  multiplyScalar(f) { this.x *= f; this.y *= f; this.z *= f; return this; }});
const wideRay = {key: "1,0,0", direction: v(Math.SQRT1_2, 0, Math.SQRT1_2)};
const centerRay = {key: "0,0,1", direction: v(0, 0, 1)};
const projection = {...components["fkc-xray-demo"], reflections: [wideRay, centerRay],
  normal: v(0, 0, 1), horizontal: v(1, 0, 0), endTemp: v(0, 0, 0), time: 2,
  detectorDistance: 60, detectorRadius: 4.7, exposure: 1, spotMaterial: {}, detector: {add() {}},
  spots: [], frameHits: new Set(), reflectionDisplays: [], reflectionParticles: {}};
for (const size of ["moving", "plate"]) {
  projection.scanMode = size === "plate" ? "plate" : "rotation";
  [projection.detectorWidth, projection.detectorHeight] = detectorSizes[size];
  projection.projectReflections(false);
  assert.equal(centerRay.hit, false, "Beamstop schattet das Zentrum in beiden Modi ab");
  assert.equal(projection.spots.length, size === "plate" ? 1 : 0);
}
assert.equal(projection.spots[0].userData.reflectionPoint.key, wideRay.key);
assert.notEqual(projection.spots[0].userData.reflectionPoint.direction, wideRay.direction);
assert.equal(projection.spots[0].userData.exposedAt, 2);
projection.clearSpots();
projection.projectReflections(scanFrame("plate", 4.5).moving);
assert.equal(projection.spots.length, 0, "Während der Drehung zeichnet die leere Platte nichts auf");
projection.projectReflections(scanFrame("plate", 5).moving);
assert.equal(projection.spots.length, 1, "In der nächsten Ruhephase nimmt die Platte neu auf");
assert.equal(Object.keys(scanModes)[0], "rotation");
const control = {...components["fkc-xray-demo"], shown: true, scanMode: "step", time: 0,
  clearSpots() {}, clearInformation() {}, updateFrame(force) { assert.ok(force); }};
control.setScanMode("detector");
assert.equal(control.scanMode, "detector");
assert.equal(control.paused, true);
for (const time of [5, 10, 15, 20, 0]) { control.nextFrame(); assert.equal(control.time, time); }
control.setScanMode("crystal");
control.showZeroAngle();
assert.equal(control.scanMode, "detector");
assert.equal(scanFrame(control.scanMode, control.time).detector, 0);
Object.assign(control, {detectorDistance: 60, exposure: 1, time: 6});
control.setDetectorDistance(40);
assert.equal(control.time, 6);
assert.equal(control.detectorRadius, 4.7 * 40 / 60);
control.setExposure(5);
assert.equal(control.exposure, 5);
assert.equal(control.time, 6);
assert.equal(control.paused, true);
control.time = 9.5;
control.setDetectorDistance(100);
assert.equal(control.time, 5, "Änderung während der Fahrt kehrt zur letzten Messposition zurück");
control.setDetectorDistance(90);
assert.equal(control.detectorDistance, 100);
const scale = () => ({set(...values) { this.values = values; }});
Object.assign(control, {detectorHousing: {scale: scale()}, detectorFace: {scale: scale()},
  detectorLabels: {scale: scale()}, detectorInfo: {}, guideAngle: 0});
control.setScanMode("plate");
assert.equal(control.detectorInfo.title, "Starre Photoplatte");
assert.deepEqual(control.detectorFace.scale.values, [...detectorSizes.plate, 1]);
assert.deepEqual(control.detectorLabels.scale.values, [...detectorSizes.plate, 1]);
assert.equal(control.guideAngle, undefined);
control.nextFrame();
control.showZeroAngle();
assert.equal(control.time, 5);
assert.equal(control.scanMode, "plate");
control.setScanMode("rotation");
assert.deepEqual(control.detectorFace.scale.values, [5.6, 4.6, 1]);
const exposureTime = 2.5;
Object.assign(demo, {time: 3, scanMode: "rotation", updateFrame(force, preserveSpots) {
  assert.equal(this.time, exposureTime); assert.equal(force, true); assert.equal(preserveSpots, true);
}});
demo.toggleReflection(point, exposureTime);
assert.equal(inspected, point);
const {spotStyle} = F.XrayDemo;
assert.ok(spotStyle(40, 1).opacity > spotStyle(60, 1).opacity);
assert.ok(spotStyle(60, 1).opacity > spotStyle(100, 1).opacity);
assert.ok(spotStyle(100, 1).radius > spotStyle(40, 1).radius);
assert.ok(spotStyle(60, 1, 12).radius < spotStyle(60, 1, 5).radius / 2);
assert.ok(spotStyle(100, 5).opacity > spotStyle(100, 0.2).opacity);
assert.equal(spotStyle(100, 5).radius, spotStyle(100, 0.2).radius);
const grid = {...components["fkc-xray-demo"], lattice: 5, detectorDistance: 60, exposure: 1,
  data: {wavelength: 0.7107}, scanMode: "plate", time: 0, updateFrame(force) { assert.ok(force); },
  rotationQ: {setFromAxisAngle() {}}, gTemp: projection.reflections[0].direction, reflections: []};
// The same reciprocal-space interval is sampled more densely for a larger direct cell.
grid.buildReciprocalGrid();
const small = grid.reciprocalPoints.length;
const Vector = grid.reciprocalPoints[0].g.constructor;
grid.gTemp = new Vector(); grid.outTemp = new Vector();
const countVisible = () => {
  grid.calculateReflections(0);
  return grid.reflections.filter(({direction: d}) => {
    return projectPlate(d,4.7,detectorSizes.plate[1]) && !blockedByBeamstop(d);
  }).length;
};
const few = countVisible();
grid.setLattice(12);
assert.ok(grid.reciprocalPoints.length > 8 * small);
assert.ok(Math.abs(grid.reciprocalPoints.find(p => p.key === "1,0,0").g.x - 1/12) < 1e-12);
assert.equal(grid.paused, true);
assert.ok(countVisible() > 2 * few && few > 0, "Bei gleicher Orientierung treffen deutlich mehr Reflexe auf die Platte");
grid.setLattice(5);
assert.equal(grid.reciprocalPoints.length, small);
const radius = 4.7;
const labels = [];
for (const beta of [0, 20, 35, 50, 65].map(deg => deg * Math.PI / 180)) {
  const points = angleGuides(beta, radius, 2.8, 2.3, labels);
  assert.ok(points.length > 0 && points.length % 6 === 0);
  for (let i = 0; i < points.length; i += 3) {
    const [x, y] = points.slice(i, i + 2);
    assert.ok(Math.abs(x) < 1.4 && Math.abs(y) < 1.15);
    const z = radius * Math.cos(beta) - x * Math.sin(beta);
    const degrees = Math.acos(z / Math.hypot(radius, x, y)) * 180 / Math.PI;
    assert.ok(Math.abs(degrees / 5 - Math.round(degrees / 5)) < 1e-8);
  }
  assert.ok(labels.length >= 2, "Jede Detektorstellung hat mehrere Beschriftungen");
  assert.equal(new Set(labels.map(label => label.degrees)).size, labels.length);
  for (const [index, {degrees, x, y}] of labels.entries()) {
    const z = radius * Math.cos(beta) - x * Math.sin(beta);
    assert.ok(Math.abs(Math.acos(z / Math.hypot(radius, x, y)) * 180 / Math.PI - degrees) < 1e-8);
    assert.ok(Math.abs(x) < 1.21 && y < 0.96);
    assert.ok(labels.slice(0, index).every(label => Math.abs(label.x - x) >= 0.36 || Math.abs(label.y - y) >= 0.20));
  }
}
const [x, y] = projectDirection(Math.sin(0.2), 0, Math.cos(0.2), 0, 1, radius);
assert.ok(Math.abs(Math.hypot(x, y) - radius * Math.tan(0.2)) < 1e-10);
console.log("Röntgen-Info: Treffer, Klick, Wegsehen, Menüpriorität und Schließen geprüft.");