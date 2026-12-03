"use strict";

(function (F) {
  const T = AFRAME.THREE;
  const kEdge = 20.0; // keV, rounded
  const {spectrumColors, electronColor, spectrumAxis, wavelength, alphaMarker, drawFilteredSpectrum, continuumIntensity: intensity,
    instrument: {voltage,current}} = F.XrayTeaching;
  const lines = {
    alpha1: {label: "Kα₁", shell: "L₃ (2p₃/₂)", energy: 17.48, color: spectrumColors.alpha},
    alpha2: {label: "Kα₂", shell: "L₂ (2p₁/₂)", energy: 17.37, color: spectrumColors.alpha},
    beta1: {label: "Kβ₁", shell: "M₃ (3p₃/₂)", energy: 19.61, color: spectrumColors.beta}
  };
  const braking = {brake: {energy: 35, offset: 0.22, bend: 0.74, travel: 0.88, frequency: 52},
    brakeSoft: {energy: 8, offset: 0.96, bend: 0.29, travel: 1.08, frequency: 21}};
  const continuum = spectrumColors.brake, modes = [...Object.keys(lines), ...Object.keys(braking)], duration = 14000;
  const info = {
    optic: ["Was bleibt nach der Optik?", "Die Graphitoptik wählt im Lehrmodell einen Bereich um Mo-Kα. Ein kleiner Teil des Kontinuums bleibt. Die Kurve ist keine Gerätekennlinie: In der angegebenen Cu-Messung wurde ein graduierter Mehrschichtspiegel verwendet."],
    impact: ["1 · Elektronenstoß", `Bei ${voltage} kV erreichen die Elektronen bis zu ${voltage} keV. Der Röhrenstrom (${current} mA) bestimmt, wie viele Elektronen pro Zeit die Mo-Anode treffen. Ein Stoß mit genügend Energie kann ein 1s-Elektron auslösen (Mo-K-Kante: ca. 20,0 keV). Eine K-Lücke bleibt zurück.`],
    alpha1: ["Kα₁: 2p₃/₂ → 1s", "Bei beiden Kα-Linien füllt ein 2p-Elektron die 1s-Lücke. Spin-Bahn-Kopplung spaltet 2p in zwei Niveaus. Aus 2p₃/₂ (L₃) entsteht Kα₁: 17,48 keV. 2s → 1s ist kein erlaubter elektrischer Dipolübergang (Δℓ = 0)."],
    alpha2: ["Kα₂: 2p₁/₂ → 1s", "Alternativ füllt ein Elektron aus 2p₁/₂ (L₂) dieselbe 1s-Lücke: Kα₂ mit 17,37 keV. Kα₁ und Kα₂ sind zwei mögliche Übergänge, nicht zwei Photonen aus einer Lücke. Beide stammen aus 2p, keiner aus 2s."],
    beta1: ["2 · Kβ₁: M₃ → K", "Auch ein Elektron aus M₃ (3p₃/₂) kann die K-Lücke füllen. Die größere Energiedifferenz ergibt Mo-Kβ₁: ca. 19,61 keV bzw. 0,632 Å. Die M₃-Lücke bleibt zurück; weitere Kβ-Linien sind hier nicht dargestellt."],
    brake: ["Bremsstrahlung · hohe Energie", "Beim kernnahen Vorbeiflug wirkt ein stärkeres elektrisches Feld. Gezeigt ist ein möglicher großer Energieverlust: 35 von 50 keV gehen ins Photon. Keine K-Lücke nötig; der Abstand legt die Photonenenergie nicht eindeutig fest."],
    brakeSoft: ["Bremsstrahlung · niedrige Energie", "Weiter vom Kern entfernt ist die Ablenkung hier schwächer. Gezeigt ist ein möglicher kleiner Energieverlust: 8 von 50 keV. Die zusätzlichen Schalen dienen nur als Orientierung; der Prozess ist kein Schalenübergang."],
    spectrum: ["4 · Spektrum der Mo-Anode", `Das Kontinuum endet bei Eₘₐₓ = eU (hier ${voltage} keV). Der Strom beeinflusst die Intensität, nicht die Grenzenergie. Rechts ist das Kα₁/Kα₂-Dublett vergrößert. Wellenlänge und Energie hängen über λ = hc/E zusammen. Intensitäten und Linienbreiten sind schematisch.`]
  };
  const clamp = t => Math.max(0, Math.min(1, t));
  const mix = (a, b, t) => a + (b - a) * t;
  const k = [-0.23, 0.04, 0.08];
  const outer = {alpha1: [0.37, 0.37, 0.04], alpha2: [0.39, -0.22, 0.16], beta1: [-0.50, 0.54, 0.32]};

  function frame(mode, elapsed) {
    const t = (elapsed % duration) / 1000, brake = braking[mode];
    const approach = clamp(t / 2) ** 1.65;
    const exit = clamp((t - 2) / (brake ? 2.1 : 1.4));
    const fillStart = 5, fillEnd = 8.3;
    const fill = clamp((t - fillStart) / (fillEnd - fillStart)), emission = brake ? 2.12 : fillEnd;
    const x = mix(-1.13, brake ? -0.05 : k[0], approach);
    const incoming = t < 2 ? [x, brake?.offset ?? k[1], k[2]] : brake
      ? [-0.05 + brake.travel * exit, brake.offset - brake.bend * exit ** 2, 0.08 + brake.bend * 0.30 * exit ** 2]
      : [k[0] + 0.92 * exit, k[1] - 0.48 * exit, k[2] + 0.13 * exit];
    return {incoming, incomingVisible: t < (brake ? 4.1 : 3.4),
      vacancy: !brake && t >= 2 && t < fillEnd, eject: !brake && t >= 2 && t < 3.45,
      ejectT: clamp((t - 2) / 1.45), fill, transfer: !brake && t >= fillStart && t < fillEnd,
      photon: clamp((t - emission) / 2.4),
      stage: t < 2 ? 0 : brake ? 4 : t < fillStart ? 1 : t < fillEnd ? 2 : 3};
  }

  function spectrum(ctx, w, h, mode, emitted = false) {
    ctx.fillStyle = "#102738"; ctx.fillRect(0, 0, w, h);
    const text = (value, x, y, size, color = "#f0f7fb") => {
      ctx.fillStyle = color; ctx.font = `${size}px Arial`; ctx.fillText(value, x, y);
    };
    text(`Vor der Optik · Mo · ${voltage} kV / ${current} mA`, 28, 44, 34);
    text("Relative Intensität", 55, 90, 24);
    const left = 64, right = 610, base = 411, top = 110;
    const x = e => mix(left, right, e / voltage);
    const active = lines[mode] || braking[mode];
    const color = active.color || continuum;
    function band(px, y, bottom, width) {
      ctx.save(); ctx.globalAlpha = emitted ? 0.33 : 0.15;
      ctx.fillStyle = color; ctx.fillRect(px - width / 2, y, width, bottom - y);
      ctx.globalAlpha = emitted ? 0.95 : 0.48;
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.strokeRect(px - width / 2, y, width, bottom - y);
      ctx.restore();
    }
    band(x(active.energy), 117, base, 20);
    ctx.strokeStyle = "#ccdbe6"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(left, top); ctx.lineTo(left, base); ctx.lineTo(right, base); ctx.stroke();
    spectrumAxis(ctx, x, base, [0, 10, 20, 30, 40, 50]);
    alphaMarker(ctx, x, base);
    text("Energie / keV", 99, 525, 23);
    text("Wellenlänge / Å", 307, 525, 23, "#a9dce9");
    ctx.strokeStyle = continuum; ctx.lineWidth = braking[mode] ? 7 : 4;
    ctx.beginPath();
    for (let i = 0; i <= 140; i++) {
      const e = voltage * i / 140, y = base - 330 * intensity(e);
      if (i === 0) ctx.moveTo(x(e), y); else ctx.lineTo(x(e), y);
    }
    ctx.stroke(); text("Bremsstrahlung", 92, 346, 23, continuum);
    if (braking[mode]) {
      const e = braking[mode].energy, y = base - 330 * intensity(e);
      ctx.fillStyle = continuum; ctx.fillRect(x(e) - 4, y - 8, 8, 16);
      text(`${e} keV`, x(e) + 8, y - 14, 22, continuum);
    }
    for (const [key, e, peak, label, offset] of [["alpha", 17.43, 166, "Kα", -46], ["beta1", lines.beta1.energy, 246, "Kβ₁", 12]]) {
      const color = key === "alpha" ? spectrumColors.alpha : lines.beta1.color;
      ctx.strokeStyle = color; ctx.lineWidth = mode.startsWith(key) ? 7 : 4;
      ctx.beginPath(); ctx.moveTo(x(e), base - 330 * intensity(e)); ctx.lineTo(x(e), peak); ctx.stroke();
      text(label, x(e) + offset, peak - 9, 27, color);
    }
    ctx.strokeStyle = "#6e98ad"; ctx.strokeRect(643, 115, 352, 426);
    text("Kα-Dublett · vergrößert", 659, 150, 25);
    ctx.fillStyle = continuum; ctx.fillRect(664, 383, 307, 3);
    const dx = e => mix(739, 887, (e - lines.alpha2.energy) / (lines.alpha1.energy - lines.alpha2.energy));
    if (mode.startsWith("alpha")) band(dx(active.energy), 178, 383, 34);
    for (const [key, py] of [["alpha2", 274], ["alpha1", 211]]) {
      const line = lines[key];
      const px = dx(line.energy);
      ctx.fillStyle = line.color; ctx.fillRect(px - (mode === key ? 5 : 2), py, mode === key ? 10 : 4, 383 - py);
      text(line.label, px - 17, py - 12, 29, line.color);
    }
    spectrumAxis(ctx, dx, 383, [lines.alpha2.energy, lines.alpha1.energy], 2, true);
    text("keV", 946, 413, 21); text("Å", 946, 440, 21, "#a9dce9");
    text("Kα₁: 2p₃/₂ → 1s", 663, 481, 23, spectrumColors.alpha);
    text("Kα₂: 2p₁/₂ → 1s", 663, 510, 23, spectrumColors.alpha);
    text(`${emitted ? "Photon" : "Gewählt"}: ${active.label || "Bremsstrahlung"} · ${String(active.energy).replace(".", ",")} keV`, 28, 553, 23, color);
    text("Schematisch · ungefiltert · weitere Kβ-Linien nicht gezeigt", 28, 582, 21);
  }

  AFRAME.registerComponent("fkc-mo-xray", {
    init() {
      this.resources = new Set();
      this.group = new T.Group();
      this.el.setObject3D("mo-xray", this.group);
      this.clock = 0; this.mode = modes[0]; this.auto = true; this.paused = false;
      this.infoKey = null; this.showInfo = true;
      this.model = new T.Group(); this.model.position.set(-0.88, 0.1, 0);
      this.group.add(this.model);
      const keep = resource => (this.resources.add(resource), resource);
      const sphere = keep(new T.SphereGeometry(1, 20, 14));
      const dot = (color, size, position) => {
        const mesh = new T.Mesh(sphere, keep(new T.MeshBasicMaterial({color, toneMapped: false})));
        mesh.scale.setScalar(size); mesh.position.set(...position); this.model.add(mesh); return mesh;
      };
      const nucleus = new T.Mesh(sphere, keep(new T.MeshStandardMaterial({color: "#8068a9", roughness: 0.44, emissive: "#281938"})));
      nucleus.scale.setScalar(0.14); this.model.add(nucleus);
      for (const [radius, width, tilt, color] of [[0.25, 0.009, 0.20, "#87b6e0"], [0.53, 0.008, -0.16, "#669faa"], [0.53, 0.008, 0.77, "#567789"], [0.75, 0.008, 0.25, spectrumColors.beta]]) {
        const ring = new T.Mesh(keep(new T.TorusGeometry(radius, width, 7, 64)),
          keep(new T.MeshBasicMaterial({color, transparent: true, opacity: 0.65, depthWrite: false})));
        ring.rotation.y = tilt; this.model.add(ring);
      }
      this.outerShells = new T.Group(); this.model.add(this.outerShells);
      for (const radius of [0.88, 1.04]) {
        const ring = new T.Mesh(keep(new T.TorusGeometry(radius, 0.007, 6, 72)),
          keep(new T.MeshBasicMaterial({color: "#a9dce9", transparent: true, opacity: 0.38, depthWrite: false})));
        this.outerShells.add(ring);
      }
      this.kElectron = dot(electronColor, 0.045, k);
      dot(electronColor, 0.041, [0.23, -0.08, -0.06]);
      this.hole = new T.Mesh(keep(new T.TorusGeometry(0.047, 0.009, 8, 24)),
        keep(new T.MeshBasicMaterial({color: "#ff826f", side: T.DoubleSide})));
      this.hole.position.set(...k); this.model.add(this.hole);
      this.donors = Object.fromEntries(Object.keys(lines).map(key => [key, dot(electronColor, 0.049, outer[key])]));
      this.projectile = dot(electronColor, 0.06, [-1.13, 0.04, 0.08]);
      this.ejected = dot(electronColor, 0.045, k);
      // Real geometry keeps the wave thick in WebGL/XR, unlike LineBasicMaterial.linewidth.
      const segment = keep(new T.CylinderGeometry(0.011, 0.011, 1, 8));
      this.wave = new T.InstancedMesh(segment, keep(new T.MeshBasicMaterial({color: spectrumColors.alpha, toneMapped: false})), 40);
      this.wave.instanceMatrix.setUsage(T.DynamicDrawUsage);
      this.wavePart = new T.Object3D();
      this.waveStart = new T.Vector3(); this.waveEnd = new T.Vector3();
      this.waveDirection = new T.Vector3(); this.waveAxis = new T.Vector3(0, 1, 0);
      this.wave.frustumCulled = false; this.model.add(this.wave);

      this.board = this.panel(1024, 604, 1.82, 1.074, [1.23, 0.28, -0.08], true);
      this.heading = this.panel(1280, 150, 5.80, 0.57, [1.16, 1.15, -0.10]);
      this.status = this.panel(950, 104, 2.28, 0.25, [-0.85, -0.33, 0.2]);
      this.controls = this.panel(960, 250, 2.30, 0.60, [-0.85, -0.79, 0.20], true);
      this.explanation = this.panel(840, 370, 1.82, 0.80, [1.23, -0.70, -0.08], true);
      const filtered = this.panel(640, 604, 1.18, 1.074, [2.82, 0.28, -0.08], true);
      drawFilteredSpectrum(filtered.ctx, filtered.w, filtered.h); filtered.texture.needsUpdate = true;
      this.filtered = filtered;
      this.paint(this.heading, "Mo-Röntgenstrahlung: Erzeugung → Spektrum → Auswahl", [`${voltage} kV · ${current} mA · ${voltage * current} W elektrisch · Graphitoptik und Atommodell schematisch`], "#102738");
      for (const [label, x, y, color] of [["K (1s)", -1.24, 0.29, "#87b6e0"], ["L₃", -0.46, 0.62, lines.alpha1.color],
        ["L₂", -0.35, -0.14, lines.alpha2.color], ["M₃", -1.55, 0.67, lines.beta1.color], ["Mo-Kern", -0.89, -0.12, "#dec7ff"]]) {
        const tag = this.panel(256, 86, 0.27, 0.09, [x, y, 0.22]);
        tag.ctx.fillStyle = "#102738"; tag.ctx.fillRect(0, 0, tag.w, tag.h);
        tag.ctx.fillStyle = color; tag.ctx.font = "bold 52px Arial"; tag.ctx.textAlign = "center";
        tag.ctx.fillText(label, tag.w / 2, 63, tag.w - 16); tag.texture.needsUpdate = true;
      }
      this.refresh(); this.renderFrame();
      F.invalidateHits?.();
    },

    panel(w, h, width, height, position, interactive = false) {
      const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
      const texture = new T.CanvasTexture(canvas);
      texture.encoding = T.sRGBEncoding; texture.minFilter = T.LinearFilter; texture.generateMipmaps = false;
      const geometry = new T.PlaneGeometry(width, height);
      const material = new T.MeshBasicMaterial({map: texture, toneMapped: false});
      [texture, geometry, material].forEach(resource => this.resources.add(resource));
      const mesh = new T.Mesh(geometry, material); mesh.position.set(...position);
      if (!interactive) mesh.raycast = () => {};
      else mesh.userData.fkcTeachingPointer = true;
      this.group.add(mesh);
      return {ctx: canvas.getContext("2d"), texture, mesh, w, h};
    },

    paint(panel, title, paragraphs, background) {
      const {ctx, w, h, texture} = panel;
      ctx.fillStyle = background; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#f0f7fb"; ctx.font = "bold 47px Arial";
      ctx.fillText(title, 24, h < 110 ? 68 : 60, w - 48);
      ctx.font = "32px Arial";
      let y = 115;
      for (const para of paragraphs) {
        let row = "";
        for (const word of para.split(" ")) {
          const next = row ? `${row} ${word}` : word;
          if (row && ctx.measureText(next).width > w - 48) { ctx.fillText(row, 24, y); y += 42; row = word; }
          else row = next;
        }
        if (row) { ctx.fillText(row, 24, y); y += 42; }
      }
      texture.needsUpdate = true;
    },

    refresh() {
      const {ctx, w, h, texture} = this.controls;
      ctx.fillStyle = "#102738"; ctx.fillRect(0, 0, w, h);
      const buttons = [
        ["auto", "Auto", this.auto], ["alpha1", "Kα₁", !this.auto && this.mode === "alpha1"],
        ["alpha2", "Kα₂", !this.auto && this.mode === "alpha2"], ["beta1", "Kβ₁", !this.auto && this.mode === "beta1"],
        ["brake", "Bremse hoch", !this.auto && this.mode === "brake"], ["brakeSoft", "Bremse niedrig", !this.auto && this.mode === "brakeSoft"],
        ["pause", this.paused ? "Weiter" : "Pause", this.paused],
        ["info", this.showInfo ? "Info aus" : "Info an", this.showInfo]
      ];
      if (this.showInfo) buttons.push(["impact", "i Stoß"], ["info-alpha1", "i Kα₁"], ["info-alpha2", "i Kα₂"], ["info-beta1", "i Kβ₁"], ["info-brake", "i Bremse hoch"], ["info-brakeSoft", "i Bremse niedrig"], ["spectrum", "i Spektrum"]);
      this.buttons = buttons.map(([id, label, on], i) => {
        const x = 8 + 119 * (i % 8), y = i < 8 ? 16 : 132;
        ctx.fillStyle = on || id === this.infoKey || id === `info-${this.infoKey}` ? "#34697c" : "#224254";
        ctx.fillRect(x, y, 111, 100);
        ctx.fillStyle = "#f0f7fb"; ctx.font = "bold 27px Arial";
        if (label.startsWith("Bremse ") || label.startsWith("i Bremse ")) {
          const lastSpace = label.lastIndexOf(" ");
          ctx.fillText(label.slice(0, lastSpace), x + 8, y + 41, 95);
          ctx.fillText(label.slice(lastSpace + 1), x + 8, y + 75, 95);
        } else ctx.fillText(label, x + 8, y + 61, 95);
        return {id, x, y};
      });
      texture.needsUpdate = true;
      this.explanation.mesh.visible = this.showInfo && Boolean(this.infoKey);
      if (this.explanation.mesh.visible) {
        const [title, body] = info[this.infoKey];
        this.paint(this.explanation, title, [body], "#183b4f");
      }
    },

    click(uv) {
      if (!uv) return;
      const x = uv.x * this.controls.w, y = (1 - uv.y) * this.controls.h;
      const button = this.buttons.find(b => x >= b.x && x <= b.x + 111 && y >= b.y && y <= b.y + 100);
      if (!button) return;
      const id = button.id;
      if (id === "pause") this.paused = !this.paused;
      else if (id === "auto" || modes.includes(id)) {
        this.auto = id === "auto"; this.mode = this.auto ? modes[0] : id;
        this.clock = 0; this.paused = false;
      } else if (id === "info") {
        this.showInfo = !this.showInfo;
        if (!this.showInfo) this.infoKey = null;
      } else {
        const key = id.replace(/^info-/, "");
        this.infoKey = this.infoKey === key ? null : key;
      }
      this.refresh(); this.renderFrame();
    },

    renderFrame() {
      const s = frame(this.mode, this.clock), line = lines[this.mode];
      const emitted = s.photon > 0;
      const spectrumKey = `${this.mode}:${emitted}`;
      if (spectrumKey !== this.spectrumKey) {
        spectrum(this.board.ctx, this.board.w, this.board.h, this.mode, emitted);
        this.board.texture.needsUpdate = true;
        this.spectrumKey = spectrumKey;
      }
      const brake = braking[this.mode];
      this.outerShells.visible = this.mode === "brakeSoft" && s.incomingVisible;
      this.projectile.position.set(...s.incoming); this.projectile.visible = s.incomingVisible;
      this.kElectron.visible = !s.vacancy; this.hole.visible = s.vacancy;
      this.ejected.visible = s.eject;
      this.ejected.position.set(k[0] - 0.42 * s.ejectT, k[1] + 0.67 * s.ejectT, k[2] + 0.26 * s.ejectT);
      for (const [key, electron] of Object.entries(this.donors)) {
        const origin = outer[key], active = this.mode === key;
        electron.position.set(...origin);
        if (active && s.transfer) electron.position.set(...origin.map((v, i) => mix(v, k[i], s.fill)));
        electron.visible = !active || s.stage < 3;
      }
      this.wave.visible = s.photon > 0;
      if (this.wave.visible) {
        this.wave.material.color.set(line?.color || continuum);
        const {waveStart: a, waveEnd: b, waveDirection: direction, wavePart: part} = this;
        const ox = line ? k[0] : -0.05, oy = brake?.offset ?? k[1];
        const frequency = brake?.frequency ?? 38;
        a.set(ox, oy, k[2]);
        for (let i = 1; i <= this.wave.count; i++) {
          const u = i / this.wave.count, d = 1.10 * s.photon * u;
          b.set(ox + d, oy + (brake ? -0.16 : 0.46) * d + 0.065 * Math.sin(frequency * d - 9 * s.photon) * Math.sin(Math.PI * u), k[2] + 0.28 * d);
          direction.subVectors(b, a);
          part.scale.set(1, direction.length() + 0.009, 1);
          part.quaternion.setFromUnitVectors(this.waveAxis, direction.normalize());
          part.position.copy(a).lerp(b, 0.5);
          part.updateMatrix(); this.wave.setMatrixAt(i - 1, part.matrix); a.copy(b);
        }
        this.wave.instanceMatrix.needsUpdate = true;
      }
      const photonStatus = line ? `${line.label} · Photon mit ${String(line.energy).replace(".", ",")} keV` : "";
      const step = ["Anflug · blau: schnelles Elektron", "Stoß · K-Elektron wird herausgelöst", `${line?.shell || ""} → K · Elektron füllt die Lücke`, photonStatus,
        `Bremsphoton · Beispiel: ${brake?.energy} keV`][s.stage];
      if (step !== this.lastStep) {
        this.paint(this.status, step, [], "#16394d"); this.lastStep = step;
      }
    },

    tick(time, delta) {
      if (this.paused || this.group?.visible === false) return;
      this.clock += Math.min(delta || 0, 100);
      if (this.clock >= duration) {
        this.clock %= duration;
        if (this.auto) { this.mode = modes[(modes.indexOf(this.mode) + 1) % modes.length]; this.refresh(); }
      }
      this.renderFrame();
    },

    setTeachingVisible(visible) { this.group.visible = visible; },

    updatePlacement(plate) {
      this.el.object3D.position.set(plate ? 2.70 : 1.45, 1.55, plate ? 3.55 : 2.35);
      this.el.object3D.rotation.y = (plate ? -143 : -148) * Math.PI / 180;
      this.group?.scale.setScalar(plate ? 0.78 : 1);
    },

    remove() {
      this.el.removeObject3D("mo-xray");
      this.resources.forEach(resource => resource.dispose());
      F.invalidateHits?.();
    }
  });

  F.MoXray = {frame, lines, braking, voltage, current, kEdge, intensity, duration, spectrum, activate(hit) {
    const demo = hit.el?.components?.["fkc-mo-xray"];
    if (!demo) return false;
    if (!F.Menu?.opened && !F.HandMenu?.opened) {
      if (hit.mesh === demo.controls.mesh) demo.click(hit.uv);
      else if (hit.mesh === demo.filtered?.mesh) {demo.showInfo = true;demo.infoKey = demo.infoKey === "optic" ? null : "optic";demo.refresh();}
    }
    return true;
  }};

  const buildRoom = F.RoomBuilder.build;
  F.RoomBuilder.build = function (parent, config, rooms) {
    const result = buildRoom.call(this, parent, config, rooms);
    if (config.id === "vorlesung-5") {
      const station = F.create("a-entity", {id: "fkc-mo-xray-station", class: "vr-action", position: "1.45 1.55 2.35", rotation: "0 -148 0"}, parent);
      station.setAttribute("fkc-mo-xray", "");
    }
    return result;
  };
})(window.FKCVR);