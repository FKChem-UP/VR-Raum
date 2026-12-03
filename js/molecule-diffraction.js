"use strict";

(function (F) {
  const T = AFRAME.THREE;
  const tau = 2 * Math.PI, lambda = 0.7107;
  // Idealized bent NOCl, Cartesian offsets in Å. No experimental crystal data.
  const atoms = [{id: "N", p: [0, 0, 0], weight: 7, color: "#81b9ff"},
    {id: "O", p: [-0.98, 0.60, 0], weight: 8, color: "#ff9292"},
    {id: "Cl", p: [1.97, 0, 0], weight: 17, color: "#abeb85"}];
  const families = {"100": [0, 1], "010": [1, 1], "200": [0, 2]};
  const cells = [[5, 6, 7], [7, 6, 7]];
  const copies = [-1, 0, 1];
  const grid = copies.flatMap(n => copies.map(column => ({n,column})));
  const initial = () => ({family: "100", cell: 0, angle: bragg("100", 0), single: false,
    view: "atoms", element: "all", running: true, speed: 1, time: 0, moveCl: false});
  function bragg(family, cell) {
    const [axis, order] = families[family];
    return 360 / Math.PI * Math.asin(lambda * order / (2 * cells[cell][axis]));
  }
  function geometry(s) {
    const [axis, order] = families[s.family], lengths = cells[s.cell], d = lengths[axis] / order;
    const theta = s.angle * Math.PI / 360, q = 2 * Math.sin(theta) / lambda;
    return {axis, order, lengths, d, theta, q, matched: Math.abs(q * d - 1) < 1e-7};
  }
  const complex = terms => terms.reduce(([re, im], {weight, phase}) =>
    [re + weight * Math.cos(phase), im + weight * Math.sin(phase)], [0, 0]);
  function contributions(s) {
    const g = geometry(s), repeats = s.single ? [0] : copies;
    const shownCells = s.single ? [{n:0,column:0}] : grid;
    const terms = shownCells.flatMap(({n,column}) => atoms.map(atom => ({...atom, n, column,
      phase: tau * g.q * (atom.p[g.axis] + n * g.lengths[g.axis]),
      p: atom.p.map((value, axis) => value + (axis === 2 ? 0 : g.lengths[axis] * (axis === g.axis ? n : column)))})));
    const group = filter => complex(terms.filter(filter));
    const sum = complex(terms), denominator = 32 * shownCells.length;
    return {g, terms, sum, intensity: (Math.hypot(...sum) / denominator) ** 2,
      atomic: atoms.map(atom => group(term => term.n === 0 && term.column === 0 && term.id === atom.id)),
      molecular: repeats.map(n => group(term => term.n === n)),
      elemental: atoms.map(atom => group(term => term.id === atom.id))};
  }
  // 1D Fourier reconstruction of a Gaussian-smoothed projection, with known model phases.
  function density(axis, cell, x, usePhases = true, moveCl = false) {
    const a = cells[cell][axis];
    let rho = 32 / a;
    for (let h = 1; h <= 16; h++) {
      const [re, im] = complex(atoms.map(atom => ({weight: atom.weight,
        phase: tau * h * (atom.p[axis] + (moveCl && atom.id === "Cl" ? 0.70 : 0)) / a})));
      const phase = tau * h * x, blur = Math.exp(-0.5 * (tau * h * 0.22 / a) ** 2);
      rho += (2 / a) * blur * (usePhases ? re * Math.cos(phase) + im * Math.sin(phase) : Math.hypot(re, im) * Math.cos(phase));
    }
    return rho;
  }
  function command(s, id) {
    if (Object.hasOwn(families, id)) { s.family = id; s.angle = bragg(id, s.cell); }
    else if (id === "bragg") s.angle = bragg(s.family, s.cell);
    else if (id === "off") {
      const {d} = geometry(s);
      s.angle = 360 / Math.PI * Math.asin((1 + 1 / 3) * lambda / (2 * d));
    } else if (id === "minus" || id === "plus") s.angle = Math.max(1, Math.min(42, s.angle + (id === "plus" ? 0.5 : -0.5)));
    else if (id === "cell") { s.cell = 1 - s.cell; s.angle = bragg(s.family, s.cell); }
    else if (id === "single") s.single = !s.single;
    else if (id === "play") s.running = !s.running;
    else if (id === "speed") s.speed = s.speed === 1 ? 0.5 : 1;
    else if (id === "moveCl") s.moveCl = !s.moveCl;
    else if (["atoms", "elements", "cells", "positions", "density"].includes(id)) s.view = id;
    else if (["N", "O", "Cl", "all"].includes(id)) s.element = id;
    else if (id === "reset") Object.assign(s, initial());
  }

  const ink = "#eaf5ff", accent = "#ffe083";
  const fmt = (n, digits = 2) => n.toFixed(digits).replace(".", ",");
  const stationId = "fkc-molecule-diffraction";
  const texts = {
    atoms: ["Was streut?", "Atome streuen, nicht Zellkanten. Das 3×3-Feld ist eine Lage des idealisierten Kristalls, keine gemessene NOCl-Struktur. Der Monitor addiert hier N, O und Cl der mittleren Zelle."],
    elements: ["Gleichartige Atome verfolgen", "Wähle N, O oder Cl: Das zeigt dieselbe Atomsorte in allen neun Zellen. Bei Bragg sind ihre Beiträge jeweils gleichphasig. N, O und Cl untereinander können phasenverschoben sein. Alle zählen zur Summe."],
    cells: ["Bragg und daneben", "Jede Kurve summiert drei Zellen einer Lage. Bei Bragg addieren sich die Lagen gleichphasig. Daneben streuen alle Atome weiter. Im gewählten Vergleich löschen sich die drei Lagen in der beobachteten Richtung aus."],
    positions: ["Reflexposition und Zellmaße", "Bei festem λ gilt 2d sin θ = λ für die gewählte Schar. Vergrößere a: (100) und (200) wandern zu kleineren Winkeln; (010) bleibt gleich. Die Marker zeigen berechnete Positionen, keine Pulverdaten."],
    density: ["Von Intensität zur Dichte", "I ∝ |F|²; die Phase fehlt. Grün: 1D-Projektion mit Modellphasen. Orange: gleiche Beträge, aber alle Phasen null. Verschiebe Cl im Rechenmodell: Intensität und Dichte ändern sich, nicht die Reflexposition."]
  };

  AFRAME.registerComponent("fkc-molecule-diffraction", {
    init() {
      this.state = initial(); this.active = false; this.resources = new Set();
      this.root = new T.Group(); this.el.setObject3D("diffraction", this.root);
      this.visual = new T.Group(); this.root.add(this.visual); this.visual.visible = false;
      this.diagram = new T.Group(); this.diagram.position.set(-1.28, 1.56, -3.15); this.visual.add(this.diagram);
      this.switchPanel = this.panel(this.root, [0, 0.38, -3.05], 2.25, 0.28, 768, 96);
      this.controls = this.panel(this.visual, [-1.28, 0.75, -3.23], 2.52, 0.98, 960, 374);
      this.monitor = this.panel(this.visual, [1.42, 1.81, -3.22], 2.62, 1.55, 1024, 606);
      this.description = this.panel(this.visual, [1.42, 0.77, -3.21], 2.62, 0.47, 1024, 184);
      const sphere = this.keep(new T.SphereGeometry(1, 14, 10));
      const bond = this.keep(new T.CylinderGeometry(0.009, 0.009, 1, 8));
      const bondMat = this.keep(new T.MeshBasicMaterial({color: "#a2b4be"}));
      this.atomMeshes = grid.flatMap(() => atoms.map(atom => {
        const obj = new T.Mesh(sphere, this.keep(new T.MeshBasicMaterial({color: atom.color})));
        obj.scale.setScalar(atom.id === "Cl" ? 0.043 : 0.034); this.diagram.add(obj); return obj;
      }));
      this.bonds = Array.from({length: grid.length * 2}, () => {
        const obj = new T.Mesh(bond, bondMat); this.diagram.add(obj); return obj;
      });
      this.cellEdges = this.line(16, "#b1c9db", 0.50, true);
      this.planes = Array.from({length: 5}, () => {
        const obj = new T.Mesh(this.keep(new T.PlaneGeometry(1.32, 0.56)), this.keep(new T.MeshBasicMaterial({
          color: "#79e4fb", transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false})));
        obj.rotation.x = -Math.PI / 2; this.diagram.add(obj); return obj;
      });
      this.rays = this.atomMeshes.map((_, i) => this.line(3, atoms[i % 3].color, 0.36));
      this.waves = this.atomMeshes.map((_, i) => this.line(97, atoms[i % 3].color, 1));
      this.indicator = new T.Mesh(sphere, this.keep(new T.MeshBasicMaterial({color: accent})));
      this.diagram.add(this.indicator);
      this.detector = new T.Mesh(this.keep(new T.PlaneGeometry(0.36, 0.38)),
        this.keep(new T.MeshBasicMaterial({color: "#76a8ce", side: T.DoubleSide, transparent: true, opacity: 0.19, depthWrite: false})));
      this.diagram.add(this.detector);
      this.caption = this.panel(this.visual, [-1.28, 2.57, -3.23], 2.5, 0.24, 880, 84);
      this.freeObjects=[this.diagram,this.controls.mesh,this.monitor.mesh,this.description.mesh,this.caption.mesh];
      if(F.DiffractionLesson){
        this.lesson=F.DiffractionLesson.mount(this);
        this.freeObjects.forEach(obj=>obj.visible=false);
      }
      this.drawSwitch();
      F.invalidateHits?.();
    },
    keep(x) { this.resources.add(x); return x; },
    panel(parent, position, width, height, w, h) {
      const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
      const texture = this.keep(new T.CanvasTexture(canvas));
      texture.encoding = T.sRGBEncoding; texture.minFilter = T.LinearFilter; texture.generateMipmaps = false;
      const mesh = new T.Mesh(this.keep(new T.PlaneGeometry(width, height)),
        this.keep(new T.MeshBasicMaterial({map: texture, toneMapped: false})));
      mesh.position.set(...position); parent.add(mesh);
      return {mesh, w, h, ctx: canvas.getContext("2d"), texture, actions: []};
    },
    line(n, color, opacity, segmented = false) {
      const geometry = this.keep(new T.BufferGeometry());
      const attr = new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage);
      geometry.setAttribute("position", attr);
      const Line = segmented ? T.LineSegments : T.Line;
      const obj = new Line(geometry, this.keep(new T.LineBasicMaterial({color, transparent: opacity < 1, opacity, depthWrite: false})));
      obj.frustumCulled = false; obj.raycast = () => {}; this.diagram.add(obj); return {obj, attr};
    },
    drawSwitch() {
      const {ctx, texture, w, h} = this.switchPanel;
      ctx.fillStyle = "#21445b"; ctx.fillRect(0, 0, w, h); ctx.fillStyle = ink;
      ctx.font = "bold 31px Arial"; ctx.textAlign = "center";
      ctx.fillText(this.active ? "Zurück zur Röntgenapparatur" : "Beugung · Lernweg öffnen", w / 2, 60);
      texture.needsUpdate = true;
    },
    setActive(active) {
      this.active = Boolean(active); this.visual.visible = this.active;
      const tube = document.getElementById("fkc-xray-experiment")?.components?.["fkc-xray-demo"];
      const mo = document.getElementById("fkc-mo-xray-station")?.components?.["fkc-mo-xray"];
      if (this.active) {
        this.tubeWasRunning = tube && !tube.paused;
        tube?.setShown(false); mo?.setTeachingVisible(false);
        if(this.lesson)this.lesson.refresh();else this.refresh();
      } else {
        tube?.setShown(true);
        if (tube) tube.paused = !this.tubeWasRunning;
        mo?.setTeachingVisible(true);
      }
      this.drawSwitch(); F.invalidateHits?.();
    },
    control(id) {
      if(id==="lesson"&&this.lesson){this.lesson.go(14);return;}
      if(this.lesson&&!this.lesson.finished){this.lesson.control(id);return;}
      command(this.state, id); this.refresh();
    },
    click(mesh, uv) {
      if (mesh === this.switchPanel.mesh) this.setActive(!this.active);
      else if(this.active&&this.lesson&&!this.lesson.finished)this.lesson.click(mesh,uv);
      else if (this.active && mesh === this.controls.mesh && uv) {
        const x = uv.x * this.controls.w, y = (1 - uv.y) * this.controls.h;
        const target = this.controls.actions.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + 57);
        if (target) this.control(target.id);
      }
    },
    refresh() {
      const s = this.state, data = this.sample = contributions(s);
      const {g, terms} = data;
      const scale = 0.065, c = Math.cos(g.theta), sn = Math.sin(g.theta);
      this.axis = {c, sn, scale};
      const p3 = p => new T.Vector3(p[1 - g.axis] * scale, p[g.axis] * scale, p[2] * scale);
      const points = terms.map(term => p3(term.p));
      this.atomMeshes.forEach((obj, i) => {
        obj.visible = i < terms.length;
        if (obj.visible) { obj.position.copy(points[i]); obj.scale.setScalar(s.element === terms[i].id ? 0.054 : terms[i].id === "Cl" ? 0.043 : 0.034); }
      });
      const up = new T.Vector3(0, 1, 0);
      this.bonds.forEach((obj, i) => {
        const a = points[3 * Math.floor(i / 2)], b = points[3 * Math.floor(i / 2) + 1 + i % 2];
        obj.visible = !!b; if (!b) return;
        const dir = b.clone().sub(a); obj.scale.y = dir.length();
        obj.position.copy(a).lerp(b, 0.5); obj.quaternion.setFromUnitVectors(up, dir.normalize());
      });
      this.cellEdges.obj.visible = !s.single;
      const edge = this.cellEdges.attr, dx=g.lengths[1-g.axis]*scale, dy=g.lengths[g.axis]*scale;
      for(let i=0;i<4;i++){
        const k=i-1.5;
        edge.setXYZ(2*i,-1.5*dx,k*dy,-0.045); edge.setXYZ(2*i+1,1.5*dx,k*dy,-0.045);
        edge.setXYZ(8+2*i,k*dx,-1.5*dy,-0.045); edge.setXYZ(9+2*i,k*dx,1.5*dy,-0.045);
      }
      edge.needsUpdate=true;
      this.planes.forEach((plane, i) => {
        plane.visible = !s.single && (g.order === 2 || i > 0 && i < 4);
        const highlighted = atoms.find(atom => atom.id === s.element);
        plane.position.y = ((i - 2) * g.d + (s.view === "elements" ? highlighted?.p[g.axis] || 0 : 0)) * scale;
        plane.material.color.set(s.view === "elements" && highlighted ? highlighted.color : "#79e4fb");
      });
      // The observed direction is fixed by the selected symmetric geometry.
      this.indicator.position.set(0.98, sn / c * 0.98, 0);
      this.detector.position.copy(this.indicator.position); this.detector.rotation.y = Math.PI/2;
      this.detector.visible = !s.single;
      this.indicator.visible = !s.single && data.intensity > 0.0001;
      this.indicator.scale.setScalar(0.022 + 0.068 * Math.sqrt(data.intensity));
      this.indicator.material.color.set(g.matched ? accent : "#b5a4de");
      this.drawControls(); this.drawDescription(); this.drawGeometry(); this.drawMonitor();
    },
    drawGeometry() {
      const s = this.state, {terms} = this.sample, {c, sn, scale} = this.axis;
      const time = s.time;
      for (const [i, term] of terms.entries()) {
        const center = this.atomMeshes[i].position;
        const ray = this.rays[i], wave = this.waves[i];
        const on = s.element === "all" || s.element === term.id;
        ray.obj.visible = wave.obj.visible = on;
        if (!on) continue;
        // Incoming k=(cosθ,-sinθ); outgoing k=(cosθ,+sinθ). Outgoing
        // phase on a common wavefront differs by (k_out-k_in)·r.
        const incoming = (center.x + 1.10) / c, outgoing = (0.98 - center.x) / c;
        ray.attr.setXYZ(0, center.x-incoming*c, center.y+incoming*sn, center.z);
        ray.attr.setXYZ(1, center.x, center.y, center.z);
        ray.attr.setXYZ(2, center.x+outgoing*c, center.y+outgoing*sn, center.z);
        ray.attr.needsUpdate = true;
        const phaseAtAtom = -tau / (lambda * scale) * (c * center.x - sn * center.y);
        for (let j = 0; j < 97; j++) {
          const d = (j - 48) * (j < 48 ? incoming : outgoing) / 48;
          const amp = 0.014 * Math.min(1, Math.abs(d) / 0.04) * Math.sin(tau * (time * 0.65 - d / (lambda * scale)) + phaseAtAtom);
          wave.attr.setXYZ(j, center.x+d*c, center.y+Math.abs(d)*sn, center.z+amp);
        }
        wave.attr.needsUpdate = true;
      }
      for (let i = terms.length; i < this.rays.length; i++) this.rays[i].obj.visible = this.waves[i].obj.visible = false;
    },
    drawControls() {
      const s = this.state, p = this.controls, ctx = p.ctx;
      ctx.fillStyle = "#132d40"; ctx.fillRect(0, 0, p.w, p.h);
      p.actions = [];
      const rows = [
        [["100", "(100)"], ["010", "(010)"], ["200", "(200)"], ["cell", `a = ${cells[s.cell][0]} Å`]],
        [["bragg", "Bragg-Stellung"], ["off", "Daneben"], ["minus", "−0,5°"], ["plus", "+0,5°"]],
        [["atoms", "Atome"], ["elements", "Atomreihen"], ["cells", "Zellbeiträge"], ["positions", "Reflexpositionen"], ["density", "Dichte"]],
        s.view === "density" ? [["moveCl", s.moveCl ? "Cl zurücksetzen" : "Cl verschieben (Dichte)"], ["all", "Alle"]] :
          [["all", "Alle"], ["N", "Nur N"], ["O", "Nur O"], ["Cl", "Nur Cl"]],
        [["single", s.single ? "Einzelmolekül" : "3 × 3 Zellen"], ["play", s.running ? "Pause" : "Weiter"], ["speed", `${s.speed}×`], ["reset", "Reset"], ...(this.lesson?[["lesson","Zum Lernweg"]]:[])]
      ];
      ctx.textAlign = "center"; ctx.font = "bold 24px Arial";
      rows.forEach((row, j) => row.forEach(([id, label], i) => {
        const w = (p.w - 20) / row.length - 8, x = 14 + i * (w + 8), y = 13 + j * 72;
        ctx.fillStyle = [s.family, s.view, s.element].includes(id) ? "#38718a" : "#25495f";
        ctx.fillRect(x, y, w, 57); ctx.fillStyle = ink; ctx.fillText(label, x + w / 2, y + 37, w - 12);
        p.actions.push({id, x, y, w});
      }));
      p.texture.needsUpdate = true;
    },
    drawDescription() {
      const s = this.state, g = this.sample.g;
      const p = this.description, ctx = p.ctx;
      ctx.fillStyle = "#132d40"; ctx.fillRect(0, 0, p.w, p.h);
      ctx.fillStyle = accent; ctx.font = "bold 32px Arial"; ctx.fillText(texts[s.view][0], 24, 43);
      ctx.fillStyle = ink; ctx.font = "27px Arial";
      let line = "", y = 82;
      for (const word of texts[s.view][1].split(" ")) {
        const next = line ? `${line} ${word}` : word;
        if (ctx.measureText(next).width > p.w - 48) { ctx.fillText(line, 24, y); y += 31; line = word; }
        else line = next;
      }
      ctx.fillText(line, 24, y); p.texture.needsUpdate = true;
      const cap = this.caption;
      cap.ctx.fillStyle = "#132d40"; cap.ctx.fillRect(0, 0, cap.w, cap.h);
      cap.ctx.fillStyle = ink; cap.ctx.font = "bold 30px Arial";
      cap.ctx.fillText(s.single ? "NOCl · Einzelmolekül · kein Bragg-Gitter" : `NOCl · 3 × 3 Zellen · (${s.family}) · d = ${fmt(g.d)} Å · 2θ = ${fmt(s.angle)}°`, 20, 53, cap.w-40);
      cap.texture.needsUpdate = true;
    },
    drawMonitor() {
      const s = this.state, data = this.sample, g = data.g, p = this.monitor, ctx = p.ctx;
      ctx.fillStyle = "#102738"; ctx.fillRect(0, 0, p.w, p.h);
      const text = (label, x, y, color = ink, size = 28) => {
        ctx.fillStyle = color; ctx.font = `${size}px Arial`; ctx.fillText(label, x, y);
      };
      const graph = (x, y, w, h, curves) => {
        ctx.strokeStyle = "#65859b"; ctx.strokeRect(x, y, w, h);
        for (const [fn, color] of curves) {
          ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.beginPath();
          for (let i = 0; i <= 180; i++) {
            const t = i / 180, yy = y + h * (0.5 - 0.46 * fn(t));
            if (i) ctx.lineTo(x + t*w, yy); else ctx.moveTo(x, yy);
          }
          ctx.stroke();
        }
      };
      const plot = ([re, im], divisor) => t => (re*Math.sin(tau*(s.time*0.65-t*2)) + im*Math.cos(tau*(s.time*0.65-t*2))) / divisor;
      if (s.view === "positions") {
        text("Positionen · 2θ · Mo-Kα (0,7107 Å)", 28, 55, accent, 36);
        const x = value => 99 + value / 18 * 850;
        cells.forEach(([a,b,c], i) => {
          const y = 214 + i*185;
          text(`a = ${a} Å    b = ${b} Å    c = ${c} Å`, 32, y-70);
          ctx.fillStyle = "#7397ab"; ctx.fillRect(99, y, 850, 2);
          for (const [j, family] of Object.keys(families).entries()) {
            const px = x(bragg(family, i)), color = atoms[j].color;
            ctx.fillStyle = color; ctx.fillRect(px-2, y-37, 4, 40);
            text(`(${family}) ${fmt(bragg(family, i))}°`, px-40, y+40+29*(j===0), color, 23);
          }
          for (const t of [0, 5, 10, 15]) text(`${t}°`, x(t)-10, y+120, ink, 20);
        });
      } else if (s.view === "density") {
        text(`Projizierte Elektronendichte entlang ${g.axis ? "b" : "a"}`, 28, 55, accent, 35);
        text("Mit Modellphasen", 34, 109, "#abeb85"); text("Beträge allein (Nullphasen-Beispiel)", 390, 109, "#ff9948");
        graph(70, 140, 880, 316, [[x => density(g.axis, s.cell, x-0.5, true, s.moveCl) / 65, "#abeb85"],
          [x => density(g.axis, s.cell, x-0.5, false, s.moveCl) / 65, "#ff9948"]]);
        text("−½", 54, 490); text("0", 502, 490); text("+½", 922, 490);
        const [re, im] = complex(atoms.map(atom => ({weight: atom.weight,
          phase: tau * g.order * (atom.p[g.axis] + (s.moveCl && atom.id === "Cl" ? 0.7 : 0)) / g.lengths[g.axis]})));
        text(`(${s.family}) · |F|²/32² = ${fmt((re*re + im*im)/1024, 3)} · Cl ${s.moveCl ? "+0,70 Å" : "unverschoben"}`, 32, 533, accent, 25);
        text("Fraktionelle Koordinate · 16 Fourier-Terme · Modell, nicht Messdaten", 32, 571, ink, 23);
      } else {
        const values = s.view === "atoms" ? data.atomic : s.view === "elements" ? data.elemental : data.molecular;
        const contributionLabels = s.view === "cells" ? (s.single ? ["Mitte"] : ["Lage −1", "Lage 0", "Lage +1"]) : atoms.map(a => a.id);
        const denominator = s.view === "atoms" ? 32 : data.terms.length / 3 * 32;
        const sum = values.reduce(([x,y], [re,im]) => [x+re,y+im], [0,0]);
        text(s.view === "atoms" ? "Atome einer Zelle → Molekülbeitrag" : s.view === "elements" ? "Atomreihen → Gesamtwelle" : "Moleküle mehrerer Zellen → Gesamtwelle", 28, 55, accent, 33);
        values.forEach((value, i) => {
          const y = 78 + i*102, color = atoms[i].color;
          text(contributionLabels[i], 30, y+49, color);
          const traces = s.view === "elements" && s.element === contributionLabels[i]
            ? data.terms.filter(term => term.id === s.element).map(term =>
              [plot(complex([term]), denominator), "#6d879a"]) : [];
          graph(144, y, 810, 78, [...traces,[plot(value, denominator), color]]);
        });
        text("Summe", 24, 450, accent);
        graph(144, 390, 810, 110, [[plot(sum, denominator), accent]]);
        const status = s.single ? "Einzelmolekül: Streuung, kein Bragg-Reflex" : g.matched ? "Bragg-Stellung" : "Neben Bragg · Reststreuung möglich";
        const max = denominator ** 2;
        text(`${status}   ·   I/Iₘₐₓ ≈ ${fmt((sum[0]**2 + sum[1]**2)/max, 3)}`, 28, 550, ink, 26);
        text("Idealisierte NOCl-Zellen · Gewichte 7 / 8 / 17 · Fernfeldmodell", 28, 586, "#aac8d8", 23);
      }
      p.texture.needsUpdate = true;
    },
    tick(_time, delta) {
      if (!this.active) return;
      if(this.lesson&&!this.lesson.finished){this.lesson.tick(Math.min(50,delta||0)/1000);return;}
      if(!this.state.running)return;
      this.state.time += Math.min(50, delta || 0) / 1000 * this.state.speed;
      this.drawGeometry();
      if (["positions", "density"].includes(this.state.view)) return;
      if (Math.floor(this.state.time * 20) !== this.monitorFrame) {
        this.monitorFrame = Math.floor(this.state.time * 20); this.drawMonitor();
      }
    },
    remove() {
      this.el.removeObject3D("diffraction"); this.resources.forEach(res => res.dispose()); F.invalidateHits?.();
    }
  });

  const get = () => document.getElementById(stationId)?.components?.["fkc-molecule-diffraction"];
  F.MoleculeDiffraction = {initial, bragg, geometry, contributions, density, command, get,
    activate(hit) {
      const demo = hit.el?.components?.["fkc-molecule-diffraction"];
      if (!demo) return false;
      if (!F.Menu?.opened && !F.HandMenu?.opened) demo.click(hit.mesh, hit.uv);
      return true;
    }};
  const build = F.RoomBuilder.build;
  F.RoomBuilder.build = function (parent, config, rooms) {
    const result = build.call(this, parent, config, rooms);
    if (config.id === "vorlesung-5") F.create("a-entity", {id: stationId, class: "vr-action"}, parent)
      .setAttribute("fkc-molecule-diffraction", "");
    return result;
  };
})(window.FKCVR);