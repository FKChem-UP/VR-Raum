"use strict";

(function (F) {
  const T = AFRAME.THREE;
  const WIDTH = 768;
  const HEIGHT = 900;
  const textInk = "#191919";
  const cueFills = ["#fff2ad", "#ffefa4", "#ffec9b", "#ffe891", "#ffe481", "#ffe070", "#ffdc61", "#ffd54d", "#ffce38"];
  const inkPalette = [["#ffcc33","Gelb"],["#ee5151","Rot"],["#507dff","Blau"],["#45d77e","Grün"],
    ["#ffffff","Weiß"],["#000000","Schwarz"],["#9950ca","Lila"],["#ff922b","Orange"]];

  function laserHand() {
    return F.Settings.laserHand === "left" ? "left" : "right";
  }

  // Zeitverzögerung und Hysterese vermeiden versehentliches Aufklappen.
  function gate(state, eligible, facing, time) {
    if (!eligible || facing < (state.open ? 0.45 : 0.75)) {
      state.open = false;
      state.since = null;
    } else if (!state.open) {
      if (state.since === null) state.since = time;
      if (time - state.since >= 300) state.open = true;
    }
    return state.open;
  }

  function selectedModel(scene) {
    const tutorial = scene.components?.["fkc-tutorial"];
    if (tutorial?.phase === "bragg") return tutorial.selectedAnimation;
    if (tutorial?.phase === "mirror" && scene.lastSelectedModel !== tutorial.mirror.root) return null;
    const model = scene.lastSelectedModel;
    return model && model.isConnected && model.modelReady &&
      model.classList.contains("interactable") ? model : F.Tutorial?.active ? null : document.getElementById("room-root");
  }

  function roomDemo() {
    if (F.Tutorial?.active) return null;
    const molecule = F.MoleculeDiffraction?.get();
    if (molecule?.active) return {demo: molecule, component: "fkc-molecule-diffraction", label: "Beugung · Lernweg"};
    for (const [id, component, label] of [["fkc-welcome-experiment", "fkc-welcome-demo", "NaCl-Demo"],
      ["fkc-xray-experiment", "fkc-xray-demo", "Röntgendemo"]]) {
      const el = document.getElementById(id);
      if (el?.isConnected && el.components?.[component]) return {demo: el.components[component], component, label};
    }
    return null;
  }

  function readViewerHead(scene, rig, position, forward, orientation) {
    const xr = scene.renderer && scene.renderer.xr;
    const reference = xr && xr.getReferenceSpace && xr.getReferenceSpace();
    const frame = scene.frame && typeof scene.frame.getViewerPose === "function"
      ? scene.frame : xr && xr.getFrame && xr.getFrame();
    if (frame && reference && rig) {
      const pose = frame.getViewerPose(reference);
      if (!pose) return false; // Trackingverlust: keine alte Augenposition verwenden.
      rig.object3D.updateWorldMatrix(true, false);
      position.copy(pose.transform.position).applyMatrix4(rig.object3D.matrixWorld);
      if (forward) forward.set(0, 0, -1).applyQuaternion(orientation.copy(pose.transform.orientation))
        .transformDirection(rig.object3D.matrixWorld);
      return true;
    }
    if (!scene.camera) return false;
    scene.camera.updateWorldMatrix(true, false);
    scene.camera.getWorldPosition(position);
    if (forward) scene.camera.getWorldDirection(forward);
    return true;
  }

  F.HandMenu = {
    opened: false,
    laserHand,
    gate,
    readViewerHead,
    legendInk(color) {
      const rgb = [1, 3, 5].map(index => parseInt(color.slice(index, index + 2), 16) / 255);
      const linear = rgb.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
      return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722 > 0.179 ? "#000000" : "#ffffff";
    },
    size: "standard",
    sizes: {small: 0.85, standard: 1, large: 1.15},
    setSize(size) {
      if (!Object.prototype.hasOwnProperty.call(this.sizes, size)) return;
      this.size = size;
      const scene = F.getScene();
      const menu = scene && scene.components["fkc-hand-menu"];
      if (menu) {
        menu.root.object3D.scale.setScalar(this.sizes[size]);
        menu.root.object3D.updateWorldMatrix(true, true);
        menu.signature = "";
      }
      F.invalidateHits();
    },
    setLaserHand(hand) {
      if (!["left", "right"].includes(hand)) return;
      F.Settings.laserHand = hand;
      const scene = F.getScene();
      const menu = scene && scene.components["fkc-hand-menu"];
      if (menu) menu.hide();
      if (F.Menu) F.Menu.blockDrawing();
      if (F.AtomLabels) {
        const labels = scene && scene.components["fkc-atom-labels"];
        if (labels) labels.clear();
      }
    },
    click(hit) {
      const scene = F.getScene();
      const menu = scene && scene.components["fkc-hand-menu"];
      if (menu) menu.click(hit);
    }
  };

  AFRAME.registerComponent("fkc-hand-menu", {
    init: function () {
      this.state = {open: false, since: null};
      this.page = "model";
      this.offset = 0;
      this.infoOffset = 0;
      this.lastClick = -Infinity;
      this.hoverIndex = -1;
      this.pressedIndex = -1;
      this.pressUntil = -Infinity;
      this.buttons = [];
      this.position = new T.Vector3();
      this.head = new T.Vector3();
      this.normal = new T.Vector3();
      this.toHead = new T.Vector3();
      this.quaternion = new T.Quaternion();
      this.rigQuaternion = new T.Quaternion();
      this.canvas = document.createElement("canvas");
      this.canvas.width = WIDTH;
      this.canvas.height = HEIGHT;
      this.ctx = this.canvas.getContext("2d");
      this.texture = new T.CanvasTexture(this.canvas);
      this.texture.minFilter = T.LinearFilter;
      this.texture.generateMipmaps = false;
      this.geometry = new T.PlaneGeometry(0.245, 0.288);
      this.material = new T.MeshBasicMaterial({
        map: this.texture, side: T.DoubleSide, depthTest: false, depthWrite: false
      });
      this.mesh = new T.Mesh(this.geometry, this.material);
      this.mesh.renderOrder = 100;
      this.mesh.frustumCulled = false;
      this.root = F.create("a-entity", {
        id: "fkc-hand-menu", class: "vr-action"
      }, this.el);
      this.root.dataset.fkcHandMenu = "true";
      this.root.setObject3D("mesh", this.mesh);
      this.cursorGeometry = new T.CircleGeometry(0.0018, 20);
      this.cursorMaterial = new T.MeshBasicMaterial({color: "#ff9d38", transparent: true,
        opacity: 0.55, depthTest: false, depthWrite: false, side: T.DoubleSide});
      this.cursor = new T.Mesh(this.cursorGeometry, this.cursorMaterial);
      this.cursor.renderOrder = 120;
      this.cursor.raycast = function () {};
      this.cursor.visible = false;
      this.root.object3D.add(this.cursor);
      this.root.object3D.visible = false;
      this.exit = () => this.hide();
      this.el.addEventListener("exit-vr", this.exit);
      F.invalidateHits();
    },

    hide: function () {
      const wasOpen = F.HandMenu.opened;
      this.state.open = false;
      this.state.since = null;
      F.HandMenu.opened = false;
      this.root.object3D.visible = false;
      if (wasOpen) {
        F.Menu.blockDrawing();
        F.invalidateHits();
      }
    },

    readPose: function (hand, source) {
      const scene = this.el;
      const xr = scene.renderer && scene.renderer.xr;
      const frame = scene.frame || (xr && xr.getFrame && xr.getFrame());
      const reference = xr && xr.getReferenceSpace && xr.getReferenceSpace();
      const rig = F.getRig();
      if (source.gripSpace && frame && reference && rig) {
        const pose = frame.getPose(source.gripSpace, reference);
        if (!pose) return false;
        this.position.copy(pose.transform.position);
        this.quaternion.copy(pose.transform.orientation);
        rig.object3D.updateWorldMatrix(true, false);
        this.position.applyMatrix4(rig.object3D.matrixWorld);
        rig.object3D.getWorldQuaternion(this.rigQuaternion);
        this.quaternion.premultiply(this.rigQuaternion);
      } else {
        hand.object3D.updateWorldMatrix(true, false);
        hand.object3D.getWorldPosition(this.position);
        hand.object3D.getWorldQuaternion(this.quaternion);
      }
      return true;
    },

    tick: function (time) {
      const scene = this.el;
      const xr = scene.renderer && scene.renderer.xr;
      const inVR = scene.is("vr-mode") || !!(xr && xr.getSession());
      const menuHand = laserHand() === "right" ? "left" : "right";
      const hand = document.getElementById(menuHand + "Hand");
      const source = inVR && F.getSource(scene, menuHand);
      const model = selectedModel(scene);
      const grabbing = Array.from(scene.querySelectorAll("[fkc-grabber]"))
        .some(el => el.components["fkc-grabber"] && el.components["fkc-grabber"].grabbed);
      if (!source || !hand || !model || !scene.camera || grabbing || F.Menu.opened) {
        this.hide();
        return;
      }
      if (!this.readPose(hand, source)) { this.hide(); return; }
      if (!readViewerHead(scene, F.getRig(), this.head)) { this.hide(); return; }
      this.toHead.copy(this.head).sub(this.position);
      const distance = this.toHead.length();
      // Näherung der Handinnenseite aus der Grip-Orientierung, kein Handtracking.
      this.normal.set(menuHand === "left" ? 1 : -1, 0, 0)
        .applyQuaternion(this.quaternion);
      const facing = this.normal.dot(this.toHead.normalize());
      const wasOpen = F.HandMenu.opened;
      const open = gate(this.state, distance > 0.20 && distance < 0.85, facing, time);
      if (!open) {
        if (wasOpen) this.hide();
        return;
      }
      F.HandMenu.opened = true;
      if (!wasOpen) {
        this.infoOffset = 0;
        F.Menu.blockDrawing();
        F.invalidateHits();
      }
      if (this.model !== model) {
        this.model = model;
        if(!["draw","plane"].includes(this.page))this.page = "model";
        this.offset = 0;
        this.infoOffset = 0;
        this.signature = "";
      }
      // An der Hand verankert, zum Kopf ausgerichtet für lesbare Beschriftung.
      // Abstand von der Hand zum Betrachter statt mitrotierender Handflächenachse.
      // Im Tutorial oberhalb und etwas vor den Controller setzen. Die normale
      // Einstellung außerhalb des Tutorials bleibt weiter vom Kopf entfernt.
      const chapter = scene.components["fkc-tutorial"];
      const animation = chapter?.selectedAnimation === model ? chapter.animation : null;
      const tutorial = !!animation || !!(F.Tutorial && F.Tutorial.allowsModel(model));
      this.position.addScaledVector(this.toHead, tutorial ? Math.min(0.05, distance - 0.20) : -0.10);
      if (tutorial) this.position.y += 0.07;
      // Trotz deckender Textur in der Overlay-Gruppe nach der Tutorialtafel.
      this.material.transparent = tutorial;
      this.mesh.renderOrder = tutorial ? 10010 : 100;
      this.cursor.renderOrder = tutorial ? 10011 : 120;
      const object = this.root.object3D;
      object.scale.setScalar(F.HandMenu.sizes[F.HandMenu.size]);
      object.position.copy(this.position);
      scene.object3D.worldToLocal(object.position);
      // +Z der Menüfläche zeigt exakt zum Viewer-/Augenmittelpunkt.
      // Welt-Oben verhindert Rollbewegungen durch die Controllerorientierung.
      object.up.set(0, 1, 0);
      object.lookAt(this.head);
      object.visible = true;
      object.updateWorldMatrix(true, true);
      const laser = document.getElementById(laserHand() + "Hand");
      const tools = laser && laser.components["fkc-controller"];
      let hoverIndex = -1;
      this.cursor.visible = false;
      if (tools && tools.source) {
        // Aktuelle Pose verwenden, nicht den Treffer des vorigen Frames.
        tools.updateRay();
        const hit = F.findHit(tools.raycaster, true);
        if (hit && hit.el === this.root && hit.uv) {
          hoverIndex = this.buttonIndex(hit.uv);
          this.cursor.position.set((hit.uv.x - 0.5) * 0.245,
            (hit.uv.y - 0.5) * 0.288, 0.001);
          this.cursorMaterial.color.set(F.Settings.lasers[laserHand()]);
          this.cursor.visible = true;
        }
      }
      this.hoverIndex = hoverIndex;
      if (performance.now() >= this.pressUntil) this.pressedIndex = -1;
      const visual = model.querySelector(".model-visual");
      const structure = visual && visual.fkcStructure;
      if(["analysis","starts"].includes(this.page) && !F.StructureAnalysis?.validate(model))this.page="model";
      const environment = F.CIF.environmentState && F.CIF.environmentState(model);
      const plane = F.AtomPlane?.get(model);
      const mirror = chapter?.phase === "mirror" ? chapter.mirror : null;
      const demo = roomDemo()?.demo;
      if (this.page === "demo" && this.demo !== demo) this.page = "model";
      const cue = mirror ? mirror.cue() : F.Draw?.mode !== "paint" ? F.Tutorial?.menuTarget(scene, model) : null;
      // Neun Abstufungen pro langsamem Puls statt Canvas-Uploads pro XR-Frame.
      const pulse = cue ? Math.round(4 + 4 * Math.cos(time * 2 * Math.PI / 1600)) : 0;
      const signature = [model.fkcVariantId, !!model.fkcPendingVisual,
        cue, pulse, mirror?.step, mirror?.drawingMenu, animation?.state.source, animation?.state.angle.toFixed(1), animation?.state.speed, animation?.state.running, animation?.state.sweep,
        model.fkcAtomLabels, model.fkcHideHydrogen, model.fkcShowHydrogenContacts, model.fkcAtomScale, this.page, this.offset, this.infoOffset,
        structure && structure.mode, structure?.contactDepth, model.fkcStyle, F.Measure && F.Measure.enabled,
        F.Measure && F.Measure.mode, this.el.components["fkc-measurements"]?.saved?.length,
        !!demo, demo?.paused, demo?.shown, demo?.data.speed, demo?.loop, demo?.playDirection, demo?.explanations,
         demo?.scanMode, demo?.detectorDistance, demo?.exposure, demo?.angleGrid, demo?.lattice,
         demo?.state?.family, demo?.state?.view, demo?.state?.angle, demo?.state?.cell,
         demo?.state?.running, demo?.state?.speed, demo?.state?.single, demo?.state?.element,
         demo?.lesson?.revision,
        this.hoverIndex, this.pressedIndex,
        F.HandMenu.size, model.fkcBondColorMode, model.fkcBondColor, model.fkcBondThickness, model.fkcHydrogenThickness, F.StructureAnalysis?.revision,
        environment && environment.enabled, environment && environment.radius,
        environment && environment.selected.size, plane?.points.length, !!plane?.mesh,
        plane?.name, plane?.color, plane?.thickness, plane?.opacity, plane?.visible,
        F.AtomPlane?.active?.root===model ? F.AtomPlane.active.points.length : null,
        F.AtomPlane?.active?.midpoint, F.AtomPlane?.midpointCount(model)].join("|");
      const modeSignature = signature + "|" + (F.Draw && [F.Draw.mode, F.Draw.color, F.Draw.opacity].join("|")) + "|" +
        [F.Settings.strokeRadius,F.Settings.laserDiameter,F.Settings.lasers?.[laserHand()]].join("|");
      if (modeSignature !== this.signature) {
        this.signature = modeSignature;
        this.render(structure, cue, pulse);
      }
    },

    click: function (hit) {
      if (!F.HandMenu.opened || !hit.uv || selectedModel(this.el) !== this.model) return;
      const time = performance.now();
      if (time - this.lastClick < 250) return;
      const index = this.buttonIndex(hit.uv);
      const button = this.buttons[index];
      if (!button) return;
      this.lastClick = time;
      this.pressedIndex = index;
      this.pressUntil = time + 180;
      F.Menu.blockDrawing();
      button.action();
      this.signature = "";
    },

    buttonIndex: function (uv) {
      const x = uv.x * WIDTH;
      const y = (1 - uv.y) * HEIGHT;
      return this.buttons.findIndex(b => x >= b.x && x <= b.x + b.w &&
        y >= b.y && y <= b.y + b.h);
    },

    render: function (structure, cue, pulse = 0) {
      const ctx = this.ctx;
      const model = this.model;
      const painting = F.Draw && F.Draw.mode === "paint";
      this.buttons = [];
      const chapter = this.el.components["fkc-tutorial"];
      const animation = chapter?.selectedAnimation === model ? chapter.animation : null;
      const availableDemo = roomDemo();
      const roomDrawing = model.id === "room-root";
      const drawing = ["draw","plane"].includes(this.page) || roomDrawing || painting ||
        this.page === "settings" && this.returnPage === "draw" || chapter?.phase === "mirror" && chapter.mirror.drawingMenu;
      const headingInk = animation ? "#782a2a" : drawing ? "#6b4613" : "#203f30";
      ctx.fillStyle = animation ? "#fbe7e5" : drawing ? "#faf5e7" : "#edf4ee";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.fillStyle = headingInk;
      ctx.font = "bold 38px Arial";
      const locked = chapter?.phase === "mirror" && !chapter.mirror.drawingMenu;
      const menuName = animation ? "Animationsmenü" : drawing ? "Zeichenmenü" : "Modellmenü";
      ctx.fillText(menuName, 28, 48, 510);
      ctx.font = "28px Arial";
      ctx.fillText(this.page === "demo" && availableDemo ? availableDemo.label :
        model.dataset.title || (roomDrawing ? "Raum" : "3D-Modell"), 28, 88, availableDemo ? 496 : 710);
      let y = 115;
      const text = (value, heading = true) => {
        ctx.fillStyle = heading ? headingInk : textInk;
        ctx.font = "28px Arial";
        ctx.fillText(value, 28, y + 30, 710);
        // Platz unter der Schriftgrundlinie für Unterlängen und Abstand zur
        // nächsten Button-/Legendenfläche, damit diese den Text nicht übermalt.
        y += 40;
      };
      const outlineCue = (id, x, y, width, height) => {
        if (!cue || id !== cue) return;
        ctx.strokeStyle = "#a66a00";
        ctx.lineWidth = 8;
        ctx.strokeRect(x + 5, y + 5, width - 10, height - 10);
        ctx.strokeStyle = "#fff3a3";
        ctx.globalAlpha = 0.38 + pulse * 0.075;
        ctx.lineWidth = 3 + pulse * 0.65;
        ctx.strokeRect(x + 5, y + 5, width - 10, height - 10);
        ctx.globalAlpha = 1;
      };
      const button = (label, action, selected = false, cueId = null) => {
        const compact = this.page === "settings" || !!structure || locked;
        const b = {x: 28, y, w: 712, h: compact ? 32 : 40, action};
        const index = this.buttons.length;
        const pressed = this.pressedIndex === index;
        const hovered = this.hoverIndex === index;
        const shift = pressed ? 4 : 0;
        ctx.fillStyle = "#8c9b92";
        ctx.fillRect(b.x, b.y + 4, b.w, b.h);
        ctx.fillStyle = cue && cueId === cue ? cueFills[pulse] : pressed ? "#f3bcbc" : hovered ? "#fff0b8" : animation ? (selected?"#e8918b":"#f2ccca") : selected ? (painting ? "#ffd665" : "#b9dcc4") : (painting ? "#ffedac" : "#d5e2d9");
        ctx.fillRect(b.x, b.y + shift, b.w, b.h);
        ctx.strokeStyle = hovered ? "#b57c00" : "#82988a";
        ctx.lineWidth = hovered ? 4 : 2;
        ctx.strokeRect(b.x, b.y + shift, b.w, b.h);
        outlineCue(cueId, b.x, b.y + shift, b.w, b.h);
        ctx.fillStyle = textInk;
        ctx.font = "29px Arial";
        ctx.fillText((selected ? "✓ " : "") + label, 43, y + (compact ? 25 : 29) + shift, 677);
        if (locked) { ctx.fillStyle = "rgba(185,185,185,0.68)"; ctx.fillRect(b.x,b.y,b.w,b.h+5); }
        else this.buttons.push(b);
        y += compact ? 38 : 46;
      };
      // Direkte Buttonreihen statt Untermenüs. Kurze Beschriftung ergänzt Symbole.
      const row = (entries, actionRow = false) => {
        const compactRow = !!structure || locked;
        const height = actionRow ? (this.page === "demo" ? 47 : 55) : compactRow ? 72 : 87;
        const w = (712 - (entries.length - 1) * 12) / entries.length;
        entries.forEach((entry, index) => {
          const x = 28 + index * (w + 12);
          const selected = !!entry.selected;
          const buttonIndex = this.buttons.length;
          const pressed = this.pressedIndex === buttonIndex;
          const hovered = this.hoverIndex === buttonIndex;
          const shift = pressed ? 9 : selected ? 5 : 0;
          ctx.fillStyle = "#8c9b92";
          ctx.fillRect(x, y + 5, w, height + 5);
          ctx.fillStyle = entry.swatch ? entry.color : cue && entry.cueId === cue ? cueFills[pulse] : pressed ? "#e99d9d" : selected ? (animation?"#e8918b":painting?"#edd8a1":"#f3bcbc") : hovered ? "#fff0b8" : animation ? "#f2ccca" : painting ? "#eee7d7" : "#d5e2d9";
          ctx.fillRect(x, y + shift, w, height);
          ctx.strokeStyle = hovered ? "#b57c00" : selected ? "#a34444" : "#82988a";
          ctx.lineWidth = hovered ? 4 : selected ? 3 : 2;
          ctx.strokeRect(x, y + shift, w, height);
          outlineCue(entry.cueId, x, y + shift, w, height);
          const plain = ["plain", "variant", "color", "opacity"].includes(entry.kind);
          const atomCount = entry.kind === "atom-size" ? 1 : entry.count || 2;
          const points = [];
          for (let i = 0; i < atomCount; i++) {
            points.push([entry.kind === "space-filling" ? x + w / 2 + (i === 0 ? -10 : 10) :
              atomCount === 1 ? x + w / 2 : x + w * (0.22 + i * 0.56 / (atomCount - 1)),
              y + shift + 22 + (atomCount > 2 && i % 2 ? 7 : 0)]);
          }
          if (!plain && entry.kind !== "space-filling" && entry.kind !== "environment") {
            ctx.strokeStyle = "#284635";
            ctx.lineWidth = entry.kind === "bond-size" ? 10 * entry.factor : entry.kind === "capped-sticks" ? 12 : entry.kind === "wires" ? 2 : 4;
            ctx.beginPath();
            points.forEach(([px, py], i) => { if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
            ctx.stroke();
          }
          if (!plain && entry.kind !== "environment") points.forEach(([px, py], i) => {
            ctx.fillStyle = entry.kind === "space-filling" && i === 1 ? "#78a486" : "#486e56";
            ctx.beginPath();
            ctx.arc(px, py, entry.kind === "atom-size" ? 14 * entry.factor : entry.kind === "space-filling" ? 15 : entry.kind === "wires" ? 3 : 7, 0, Math.PI * 2);
            ctx.fill();
          });
          if (entry.kind === "environment") {
            const cx = x + w / 2;
            ctx.fillStyle = "#486e56";
            ctx.beginPath(); ctx.arc(cx, y + shift + 22, 6, 0, Math.PI * 2); ctx.fill();
            const count = entry.radius ? Math.round(entry.radius * 2) : 0;
            for (let i = 0; i < count; i++) {
              const angle = i * Math.PI * 2 / count;
              ctx.globalAlpha = 0.35;
              ctx.beginPath();
              ctx.arc(cx + Math.cos(angle) * 19, y + shift + 22 + Math.sin(angle) * 14, 4, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.globalAlpha = 1;
          }
          if (entry.kind === "color" && !entry.swatch) {
            ctx.fillStyle = entry.color;
            ctx.fillRect(x + w / 2 - 14, y + shift + 10, 28, 20);
          }
          if (entry.kind === "angle") {
            ctx.beginPath();
            ctx.lineWidth = 2;
            ctx.arc(points[1][0], points[1][1], 14, Math.PI * 1.15, Math.PI * 1.85);
            ctx.stroke();
          }
          if (entry.kind === "polyhedral") {
            ctx.strokeStyle = "#486e56";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x + w / 2, y + shift + 8);
            ctx.lineTo(x + w / 2 + 22, y + shift + 27);
            ctx.lineTo(x + w / 2, y + shift + 38);
            ctx.lineTo(x + w / 2 - 22, y + shift + 27);
            ctx.lineTo(x + w / 2, y + shift + 8);
            ctx.lineTo(x + w / 2, y + shift + 38);
            ctx.stroke();
          }
          ctx.fillStyle = entry.swatch ? F.HandMenu.legendInk(entry.color) : textInk;
          ctx.font = "23px Arial";
          ctx.textAlign = "center";
          if(entry.heading) {
            if(entry.heading==="Ansicht"||entry.heading==="Style")ctx.font="bold 23px Arial";
            ctx.fillText(entry.heading,x+w/2,y+shift+29,w-12);
            ctx.font="23px Arial";
          }
          const labelY = entry.swatch || entry.kind === "plain" && !entry.heading ? height/2+8 : compactRow ? 63 : 73;
          const words = entry.label.split(" ");
          const detail = this.page === "demo" && entry.label.endsWith("(pausiert)");
          const wrap = entry.kind === "plain" && !entry.heading && this.page !== "settings" &&
            words.length > 1 && (detail || typeof ctx.measureText === "function" && ctx.measureText(entry.label).width > w - 18);
          if (wrap) {
            const split = detail ? words.length - 1 : words.slice(1).reduce((best, _, i) => {
              const cut = i + 1;
              const width = n => Math.max(ctx.measureText(words.slice(0,n).join(" ")).width, ctx.measureText(words.slice(n).join(" ")).width);
              return width(cut) < width(best) ? cut : best;
            }, 1);
            ctx.fillText(words.slice(0,split).join(" "), x + w / 2, y + shift + labelY - 13, w - 12);
            ctx.fillText(words.slice(split).join(" "), x + w / 2, y + shift + labelY + 10, w - 12);
          } else ctx.fillText((entry.swatch && selected ? "✓ " : "")+entry.label, x + w / 2, y + shift + labelY, w - 12);
          ctx.textAlign = "left";
          if (entry.disabled || locked && !entry.enabled) { ctx.fillStyle="rgba(185,185,185,0.68)"; ctx.fillRect(x,y,w,height+10); }
          else this.buttons.push({x, y, w, h: height + 10, label: entry.label, kind: entry.kind, action: entry.action});
        });
        y += height + 13;
      };
      const tile = (label, action, selected=false, cueId=null) => ({kind:"plain", label, action, selected, cueId});
      if (availableDemo && this.page === "demo") {
        const {demo, component} = availableDemo;
        if (component === "fkc-molecule-diffraction") {
          const s = demo.state;
          const action = (id, label, selected) => tile(label, () => demo.control(id), selected);
          row([tile("‹ Zurück", () => { this.page = this.demoReturn || "model"; }),
            tile("Zur Röntgenapparatur", () => { demo.setActive(false); this.page = "model"; })], true);
          if(demo.lesson&&!demo.lesson.finished){
            text(`Schritt ${demo.lesson.step+1} von 15`);
            const choices=F.DiffractionLesson.actions(demo.lesson.state);
            for(let i=0;i<choices.length;i+=2)row(choices.slice(i,i+2).map(([id,label])=>action(id,label)),true);
            row([action("back","‹ Schritt"),action("next",demo.lesson.step===14?"Freies Experiment":"Schritt ›")],true);
            row([action("play",demo.lesson.state.running?"Pause":"Weiterlaufen"),action("reset","Ausgangslage")],true);
            this.texture.needsUpdate=true;return;
          }
          row(["100", "010", "200"].map(id => action(id, `(${id})`, s.family === id)), true);
          row([action("bragg", "Bragg-Stellung"), action("off", "Daneben"), action("cell", s.cell ? "a = 7 Å" : "a = 5 Å")], true);
          row([action("minus", "−0,5°"), action("plus", "+0,5°"), action("single", s.single ? "Einzelmolekül" : "3 × 3 Zellen")], true);
          row([action("atoms", "Atome", s.view === "atoms"), action("elements", "Atomreihen", s.view === "elements"),
            action("cells", "Zellbeiträge", s.view === "cells")], true);
          row([action("positions", "Reflexpositionen", s.view === "positions"), action("density", "Dichte", s.view === "density")], true);
          row(["all", "N", "O", "Cl"].map(id => action(id, id === "all" ? "Alle" : `Nur ${id}`, s.element === id)), true);
          row([action("play", s.running ? "Pause" : "Weiter"), action("speed", `${s.speed}×`), action("reset", "Reset")], true);
          if(demo.lesson)row([action("lesson","Zum Lernweg")],true);
          this.texture.needsUpdate = true; return;
        }
        const nacl = component === "fkc-welcome-demo";
        const change = action => () => {
          action();
          if (!nacl) {
            if (!demo.shown) demo.setShown(true);
            if (demo.shown) demo.paused = false;
          }
        };
        row([tile("‹ Zurück", () => { this.page = this.demoReturn || "model"; })], true);
        row([tile(demo.paused ? "Start / Weiter" : "Pause", () => {
          if (!demo.shown) demo.setShown(true);
          demo.paused = !demo.paused;
          demo.updateAnimation?.(true);
        }), tile("Zum Anfang (pausiert)", () => demo.restart())], true);
        if (nacl) text("Abspieltempo");
        row([0.5, 1, 2].map(speed => tile(`${String(speed).replace(".", ",")}×`,
          change(() => demo.el.setAttribute(component, "speed", speed)), demo.data.speed === speed)), true);
        if (nacl) {
          row([tile("Nächste Phase", () => demo.nextPhase()), tile(
            demo.playDirection > 0 ? "Richtung: Salzprobe" : "Richtung: Elementarzelle", () => demo.reverseDirection())], true);
          row([tile(`Wiederholen: ${demo.loop ? "an" : "aus"}`, () => { demo.loop = !demo.loop; }, demo.loop)], true);
        } else {
          text(demo.scanMode === "plate" ? "Photoplatte · 120° · eine Kristalllage je Bild" : demo.scanMode === "rotation" ?
            "Dauerrotation · Detektor fährt zwischen den Bildern" : "Schrittmodus · während des Frames stehen beide Achsen");
          const modes = Object.entries(F.XrayDemo.scanModes).map(([id, label]) =>
            tile(id === "plate" ? "Photoplatte" : label, change(() => demo.setScanMode(id)), demo.scanMode === id));
          row(modes.slice(0, 3), true); row(modes.slice(3), true);
          row([tile("Nächstes Bild (pausiert)", () => demo.nextFrame()),
            ...(demo.scanMode === "plate" ? [] : [tile("Detektorzentrum auf 0°", () => demo.showZeroAngle())])], true);
          row(F.XrayDemo.latticeOptions.map(value => tile(`Zelle: a = ${value} Å`,
            change(() => demo.setLattice(value)), demo.lattice === value)), true);
          row(F.XrayDemo.distances.map(distance => tile(`${distance} mm`,
            change(() => demo.setDetectorDistance(distance)), demo.detectorDistance === distance)), true);
          text("Belichtungszeit · Helligkeit im Modell");
          row(F.XrayDemo.exposures.map(seconds => tile(`${String(seconds).replace(".", ",")} s`,
            change(() => demo.setExposure(seconds)), demo.exposure === seconds)), true);
          row([tile(demo.explanations ? "i-Markierungen ausblenden" : "i-Markierungen einblenden",
            () => demo.setExplanations(!demo.explanations), demo.explanations), tile("Info schließen", () => demo.clearInformation())], true);
          row([tile(demo.shown ? "Demo ausblenden" : "Demo einblenden", () => demo.setShown(!demo.shown)),
            tile(`Winkelraster: ${demo.angleGrid ? "an" : "aus"}`, change(() => demo.setAngleGrid(!demo.angleGrid)), demo.angleGrid)], true);
        }
        if (nacl) row([tile(demo.shown ? "Demo ausblenden" : "Demo einblenden", () => demo.setShown(!demo.shown))], true);
        this.texture.needsUpdate = true;
        return;
      }
      if (availableDemo && !animation && (this.page === "model" || roomDrawing && this.page !== "settings")) {
        const demoButton = tile(availableDemo.label, () => {
          this.demoReturn = this.page;
          this.demo = availableDemo.demo;
          this.page = "demo";
        });
        const molecule = F.MoleculeDiffraction?.get();
        row(molecule && !molecule.active ? [demoButton, tile("Beugung · Lernweg", () => {
          molecule.setActive(true); this.demoReturn = this.page; this.demo = molecule; this.page = "demo";
        })] : [demoButton], true);
      }
      if(this.page==="analysis" && F.StructureAnalysis?.state){
        const tool=F.StructureAnalysis,state=tool.state;
        text("Struktur analysieren");
        text(state.ringMode ? `Ring ${state.first?2:1}: im Umlauf wählen (${state.points.size})` :
          `Trigger: Atome auswählen oder abwählen (${state.points.size})`,false);
        if(state.ringMode){
          if(state.result){
            const r=state.result;
            text(`Schwerpunktabstand: ${r.distance.toFixed(3)} Å`,false);
            text(`Winkel der Ringebenen: ${r.angle.toFixed(1)}°`,false);
            text(`Senkrecht zu Ring 1: ${r.height.toFixed(3)} Å`,false);
            text(`Versatz in Ebene 1: ${r.offset.toFixed(3)} Å`,false);
          }else if(state.points.size>=3)row([tile(state.first?"Ring 2 auswerten":"Ring 1 übernehmen",()=>tool.acceptRing())],true);
        }else if(state.points.size){
          const actions=[];
          if(state.points.size===1)actions.push(tile("Koordinationshülle",()=>tool.apply(true)));
          actions.push(tile("Auswahl ausblenden",()=>tool.hideSelected()));
          if(actions.length)row(actions,true);
        }
        row([tile(state.ringMode?"Ringvergleich neu":"Zwei Ringe vergleichen",()=>{tool.begin(model);tool.state.ringMode=true;}),
          tile("Auswahl leeren",()=>tool.begin(model))],true);
        row([tile("Zum Modellmenü",()=>{tool.cancel();this.page="model";}),
          tile("Analysegeometrie zurücksetzen",()=>{F.CIF.resetSelectionGeometry(model);tool.begin(model);})],true);
        if(state.group?.userData.fkcHiddenSites?.size)row([tile("Ausgeblendete Atome wieder zeigen",()=>tool.hideSelected(true))],true);
        this.texture.needsUpdate=true;return;
      }
      const drawingActions = (undo, clear, cueId=null) => row([
        tile("Letzten Strich entfernen",undo,false,cueId), tile("Alle Zeichnungen zurücksetzen",clear)
      ]);
      const paintColors = (select, cueFor=()=>null, selectedColor=F.Draw?.color) => {
        for(let i=0;i<inkPalette.length;i+=4)row(inkPalette.slice(i,i+4).map(([color,label])=>({
          label,kind:"color",swatch:true,color,selected:selectedColor===color,cueId:cueFor(color),action:()=>select(color)
        })),true);
      };
      if (chapter?.phase === "mirror" && chapter.mirror.drawingMenu) {
        const mirror = chapter.mirror;
          text("Stiftfarbe · je Spiegel eine andere Farbe");
          paintColors(color=>mirror.color(color),color=>mirror.unused(color)?"mirror:color":null);
          text("Strichdicke");
          row([0.002,0.004,0.008].map(radius=>({label:radius*2000+" mm",kind:"bond-size",factor:radius/0.008,
            selected:F.Settings.strokeRadius===radius,action:()=>{F.Settings.strokeRadius=radius;}})));
          text("Deckkraft");
          row([0.35,0.6,1].map(opacity=>({label:Math.round(opacity*100)+" %",kind:"opacity",
            selected:F.Draw.opacity===opacity,action:()=>{F.Draw.opacity=opacity;}})));
          drawingActions(()=>mirror.undo(),()=>mirror.clear(),"mirror:undo");
          if(mirror.step===13)row([tile("Zum Modellmenü",()=>mirror.modelMenu(),false,"mirror:model")],true);
        this.texture.needsUpdate=true;return;
      }
      if (animation) {
        const state = animation.state;
        const control = (id, title, selected = false) => tile(title, () => {
          F.Bragg.command(state, id);
          if (id === "reset" && chapter.animationStep >= 3 && chapter.animationStep < F.Bragg.tasks.length) {
            chapter.distanceInfoOpened = false; chapter.animationStep = 3; chapter.render();
          }
        }, selected, id);
        row([control("play", state.running ? "Pause" : "Start", state.running),control("reset", "Animation zurücksetzen")]);
        text("Abspieltempo");
        row([["quarter",0.25,"¼×"],["slow",0.5,"½×"],["normal",1,"1×"],["fast",2,"2×"]].map(
          ([id,speed,label])=>control(id,label,state.speed===speed)));
        row([["mo", "Mo Kα"], ["cu", "Cu Kα"]].map(([id, label]) => ({label, kind: "plain",
          selected: state.source === id, cueId:"source:"+id, action: () => F.Bragg.command(state, id)})));
        text(`Detektorwinkel 2θ: ${state.angle.toFixed(1)}°`);
        row([control("bragg", "Bragg-Stellung", state.angle === F.Bragg.angleFor(1, state.source)),
          control("compare", "Vergleich: halbe Welle versetzt", state.angle === F.Bragg.angleFor(1.5, state.source))]);
        row([control("minus","−1°"),control("plus","+1°"),control("sweep",state.sweep?"Winkellauf anhalten":"Winkellauf starten",!!state.sweep)]);
        this.texture.needsUpdate = true;
        return;
      }
      if (this.page === "settings") {
        // Kompaktere Einstellungszeilen lassen Platz für Palette und Reichweite.
        button("Zurück", () => { this.page = this.returnPage || "model"; });
        text("Handmenügröße · gilt für die Sitzung");
        row([["small", "Kleiner (85 %)"], ["standard", "Standard (100 %)"], ["large", "Größer (115 %)"]].map(
          ([size,title])=>tile(title,()=>F.HandMenu.setSize(size),F.HandMenu.size===size)));
        if (this.returnPage === "draw" || roomDrawing) {
          text("Laserfarbe · aktive Hand");
          paintColors(color=>{F.Settings.lasers[laserHand()]=color;},undefined,F.Settings.lasers?.[laserHand()]);
          text("Laserbreite · unabhängig von der Strichdicke");
          row([1,3,6].map(mm=>tile(`${mm} mm`,()=>{F.Settings.laserDiameter=mm/1000;},F.Settings.laserDiameter===mm/1000)),true);
        } else if (painting) {
          text("Malfarbe · unabhängig von der Laserfarbe");
          paintColors(color=>{F.Draw.color=color;});
          text("Strichdicke");
          row([0.002, 0.004, 0.008, 0.016].map(radius => ({label: radius * 2000 + " mm", kind: "bond-size", factor: radius / 0.008,
            selected: F.Settings.strokeRadius === radius, action: () => { F.Settings.strokeRadius = radius; }})));
          text("Deckkraft · gilt für neue Striche");
          row([0.2, 0.35, 0.6, 1].map(opacity => ({label: Math.round(opacity * 100) + " %", kind: "opacity",
            selected: F.Draw.opacity === opacity, action: () => { F.Draw.opacity = opacity; }})));
        } else if (structure) {
          text("Bindungsfarben · nur Ball-and-Stick");
          row([["auto", "Style-Standard"], ["element", "Endatomfarben"], ["uniform", "Einheitliche Farbe"]].map(
            ([mode,title])=>tile(title,()=>F.CIF.setBondAppearance(model,mode),(model.fkcBondColorMode||"auto")===mode)));
          text("Farbwahl aktiviert einheitliche Bindungsfarbe");
          row([["#949494", "Grau"], ["#eeeeee", "Weiß"], ["#ff9d38", "Orange"], ["#000000", "Schwarz"]].map(([color, title]) => ({
            label: title, kind: "color", color, selected: model.fkcBondColorMode === "uniform" && (model.fkcBondColor || "#949494") === color,
            action: () => F.CIF.setBondAppearance(model, "uniform", color)
          })));
          text("Bindungsdicke · nur Ball-and-Stick");
          row([0.5, 0.75, 1].map(factor => ({label: Math.round(factor * 100) + " %", kind: "bond-size", factor,
            selected: (model.fkcBondThickness || 1) === factor,
            action: () => F.CIF.setBondThickness(model, factor)})));
          if(structure.hydrogenContacts?.length || (structure.environmentCell || structure.hydrogenCell || structure.contactExpansion?.cell)?.hydrogenContacts?.length){
            text("H-Brücken · Dicke");
            row([0.5,1,2].map(factor=>tile(`${factor*100} %`,()=>F.CIF.setHydrogenThickness(model,factor),
              (model.fkcHydrogenThickness || 1)===factor)),true);
          }
          text("Atomgröße · nur Ball-and-Stick");
          row([0.5, 0.75, 1].map(factor => ({label: Math.round(factor * 100) + " %", kind: "atom-size", factor,
            selected: (model.fkcAtomScale || 1) === factor,
            action: () => F.CIF.setAtomOptions(model, undefined, factor)})));
        } else text("Bindungsfarben nur bei CIF-Modellen verfügbar.");
        this.texture.needsUpdate = true;
        return;
      }
      if (drawing) {
        row([tile(`Malmodus: ${painting ? "An" : "Aus"}`,()=>F.Draw.setMode(painting?"laser":"paint"),painting),
          ...(!roomDrawing && F.AtomPlane?.get(model)?.mesh ? [this.page === "plane" ?
            tile("Zum Zeichenmenü",()=>{this.page="draw";}) : tile("Ebenen bearbeiten",()=>{this.page="plane";})] : [])],true);
        const plane=F.AtomPlane?.get(model);
        if(this.page==="plane" && plane?.mesh){
          const style=change=>F.AtomPlane.style(plane,change);
          text(`${plane.name || "Ebene"} · Farbe`);paintColors(color=>style({color}),undefined,plane.color);
          text("Dicke der Ebene");row([0.004,0.008,0.016].map(thickness=>tile(thickness*1000+" mm",()=>style({thickness}),plane.thickness===thickness)),true);
          text("Deckkraft der Ebene");row([0.2,0.35,0.6,1].map(opacity=>tile(opacity*100+" %",()=>style({opacity}),plane.opacity===opacity)),true);
          row([tile("Nächste Ebene",()=>F.AtomPlane.nextPlane(model)),
            tile(plane.visible?"Ebene ausblenden":"Ebene einblenden",()=>style({visible:!plane.visible})),
            tile("Ebene entfernen",()=>F.AtomPlane.clear(model))],true);
          row([tile("Ebene vergrößern",()=>style({displaySize:Math.max(plane.displaySize || 1,plane.fitSize || 1)*1.5})),
            tile("Größe zurücksetzen",()=>style({displaySize:1,fitSize:1}))],true);
        }else{
          text("Stiftfarbe"); paintColors(color=>{F.Draw.color=color;});
          text("Strichdicke"); row([2,4,8,16].map(mm=>tile(`${mm*2} mm`,()=>{F.Settings.strokeRadius=mm/1000;},F.Settings.strokeRadius===mm/1000)),true);
          text("Deckkraft"); row([0.2,0.35,0.6,1].map(opacity=>tile(`${opacity*100} %`,()=>{F.Draw.opacity=opacity;},F.Draw.opacity===opacity)),true);
          const room = document.getElementById("room-root");
          drawingActions(()=>{const stroke=F.Draw.strokes.filter(s=>room?.contains(s.owner)).at(-1);if(stroke)F.Draw.remove(stroke);},()=>{if(room)F.Draw.clear(room);});
        }
        if(F.AtomPlane?.midpointCount(model)){
          row([tile("Mittelpunkte entfernen",()=>F.AtomPlane.clearMidpoints(model))],true);
        }
      } else {
        const page=this.page || "model", tool=F.StructureAnalysis;
        const go=p=>{if(page==="starts")tool?.cancel();this.page=p;};
        const grid=entries=>{for(let i=0;i<entries.length;i+=2)row(entries.slice(i,i+2));};
        const link=(label,p,target)=>tile(label,()=>go(p),false,target);
        const variants=model.fkcVariants || [];
        const styles=structure ? F.CIF.availableStyles(structure) : [];
        const modes=F.AtomLabels.modes, labelMode=model.fkcAtomLabels || "hover";
        const hasShell=!!structure?.contactExpansion, hasMolecules=!!structure?.environmentCell && structure.mode==="molecule";
        const neighborPage=hasShell && hasMolecules ? "neighbors" : hasShell ? "shells" : "molecules";
        const targetPage=cue?.startsWith("variant:")?"views":cue?.startsWith("measure:")?"measure":
          cue?.startsWith("environment:")?"molecules":cue==="plane:start"?"tools":"model";
        const routeToTarget = page === "neighbors" && targetPage === "molecules";
        const contacts=structure?.hydrogenContacts?.length ? structure.hydrogenContacts :
          (structure?.environmentCell || structure?.hydrogenCell || structure?.contactExpansion?.cell)?.hydrogenContacts;
        if(page!=="model")row([{...link("‹ Modellmenü","model",page!==targetPage && !routeToTarget?cue:null),enabled:locked}]);
        if(page==="views"){
          text("Ansicht wählen");
          grid(variants.map(v=>({...tile(v.title,()=>{if(!model.fkcPendingVisual){F.switchVariant(model,v.id);go("model");}},v.id===model.fkcVariantId,"variant:"+v.id),kind:"variant"})));
          if(structure && ["cell","cell-complete"].includes(structure.mode) && (structure.canComplete || structure.name?.startsWith("Co-Produkt1")))
            row([tile("Randmoleküle vervollständigen",()=>F.CIF.setCompleteCell(model,structure.mode!=="cell-complete"),structure.mode==="cell-complete")]);
        }else if(page==="styles"){
          text("Style wählen");grid(styles.map(s=>({...tile(s.title || s.id,()=>F.CIF.setStyle(model,s.id),s.id===(model.fkcStyle||"ball-stick")),kind:s.id})));
          if(styles.some(s=>s.id==="ellipsoid")){
            text("Ellipsoide: 50-%-Auslenkungsfläche",false);
            text("Kleine Kugeln: keine gültigen anisotropen Daten.",false);
          }
        }else if(page==="measure"){
          text("Messen · erneut drücken zum Beenden");
          const ids=["distance","angle","torsion"];
          if(F.AtomPlane?.get(model)?.normalAngstrom)ids.push("pointPlane");
          grid(ids.map(id=>({...tile(F.Measure.titles[id],()=>F.Measure.toggleMode(id),F.Measure.enabled && F.Measure.mode===id,"measure:"+id),
            kind:id==="pointPlane"?"plain":id,count:F.Measure.counts[id]})));
          row([{...tile("Letzte Messung rückgängig",()=>F.Measure.undoLast()),
            disabled: !this.el.components["fkc-measurements"]?.saved?.length},
            tile("Alle Messungen zurücksetzen",()=>this.el.components["fkc-measurements"].reset())]);
        }else if(page==="tools"){
          text("Weitere Werkzeuge");
          const active=F.AtomPlane?.active, pending=active?.root===model;
          if(F.AtomPlane)grid([{...tile(pending && !active.midpoint?"Ebene abbrechen":"Ebene aus Punkten",()=>locked?chapter.mirror.startPlane():F.AtomPlane.begin(model),false,"plane:start"),enabled:locked && chapter.mirror.step>=14},
            tile(pending && active.midpoint?"Mittelpunkt abbrechen":"Mittelpunkt aus zwei Punkten",()=>F.AtomPlane.begin(model,{midpoint:true}))]);
          if(tool && !chapter?.phase)row([tile("Auswahl, Polyeder und Ringe",()=>{tool.begin(model);go("analysis");})]);
          row([tile("Modell zurücksetzen",()=>F.resetTarget(model))]);
        }else if(page==="neighbors"){
          text("Nachbarn hinzufügen");row([link("Kontakten folgen","shells"),link("Nachbarmoleküle zeigen","molecules",cue)]);
        }else if(page==="shells" || page==="starts"){
          text("Kontakten folgen");
          if(page==="starts"){
            const count=tool?.state?.points.size || 0;
            text(`Trigger: Startpunkte markieren (${count})`,false);
            row([{...tile("Auswahl erweitern",()=>tool.apply(false)),disabled:!count},link("Auswahl beenden","shells")]);
          }else if(hasShell){
            const depth=structure.contactDepth;
            text(`Gesamter Ausschnitt · ${depth} zusätzliche Schalen`);
            row([{...tile("− Eine Schale",()=>F.CIF.setContactDepth(model,depth-1)),disabled:depth<=0},
              {...tile("+ Eine Schale",()=>F.CIF.setContactDepth(model,depth+1)),disabled:depth>=F.CIF.maxContactDepth}]);
            if(tool)row([tile("Startpunkte wählen",()=>{tool.begin(model);go("starts");}),tile("Erweiterungen zurücksetzen",()=>F.CIF.resetSelectionGeometry(model))]);
          }
        }else if(page==="molecules" && hasMolecules){
          const state=F.CIF.environmentState(model), radii=[1.5,2,2.5,3,4,5];
          text("Nachbarmoleküle zeigen");text(`Radius: ${String(state.radius).replace(".",",")} Å · ${state.selected.size} übernommen`,false);
          const radiusCue=cue==="environment:3"?cue:null;
          row([-1,1].map(delta=>{const next=radii[radii.indexOf(state.radius)+delta];return {
            ...tile(delta<0?"− Radius":"+ Radius",()=>F.CIF.setEnvironment(model,true,next),false,
              (3-state.radius)*delta>0?radiusCue:null),disabled:next===undefined};}));
          row([tile(state.enabled?"Vorschau ausschalten":"Vorschau einschalten",()=>F.CIF.setEnvironment(model,!state.enabled),state.enabled,
            state.enabled?"environment:off":state.radius===3?radiusCue:null),tile("Übernahme zurücksetzen",()=>F.CIF.resetEnvironment(model))]);
          text("Transparentes Molekül anklicken, um es zu behalten.",false);
        }else{
          const hasCif=!!structure;
          const nav=(heading,label,p,enabled,route=p)=>({...link(label,p,targetPage===route?cue:null),heading,disabled:!enabled});
          row([nav("Ansicht",variants.find(v=>v.id===model.fkcVariantId)?.title || variants[0]?.title || "Einzelansicht","views",variants.length || structure?.canComplete),
            nav("Style",styles.find(s=>s.id===(model.fkcStyle||"ball-stick"))?.title || "Kugel–Stab","styles",hasCif)]);
          const overlay=model.querySelector(".model-visual")?.getObject3D?.("mesh");
          const show=!!model.fkcShowHydrogenContacts;
          const drawn=overlay?.userData.fkcHasVisibleHBridge;
          row([{...tile(model.fkcHideHydrogen?"Ausgeblendet":"Sichtbar",()=>F.CIF.setAtomOptions(model,!model.fkcHideHydrogen),false,"hide-hydrogen"),heading:"H-Atome",disabled:!hasCif},
            {...tile(!contacts?.length?(show?"An · keine Daten":"Aus · keine Daten"):show?(drawn?"An":"An · 0 im Ausschnitt"):"Aus",()=>F.CIF.setHydrogenContacts(model,!show),show),
              heading:contacts?.some(c=>c.inferred)?"Mögliche H-Brücken":"H-Brücken",disabled:!hasCif}]);
          row([nav("Nachbarn hinzufügen",hasShell||hasMolecules?"Ausschnitt erweitern":"Nicht verfügbar",neighborPage,hasShell||hasMolecules,"molecules"),
            nav("Messen",F.Measure.enabled?F.Measure.titles[F.Measure.mode]:"Distanz · Winkel · Torsion","measure",hasCif)]);
          row([{...tile(modes[labelMode],()=>{const keys=Object.keys(modes);F.AtomLabels.setMode(model,keys[(keys.indexOf(labelMode)+1)%keys.length]);}),heading:"Atomlabels",disabled:!hasCif},
            {...nav("Weitere Werkzeuge","Ebenen · Punkte · Analyse","tools",true),enabled:locked && chapter.mirror.step>=14}]);
        text(structure?.atoms.some(atom=>atom.siteOccupants) ? "Mischplatz: zwei Farben, Anteile am Label" : "Legende: Atomsorten");
        if (structure) {
          const colors = new Map();
          const visual = model.querySelector(".model-visual");
          visual.object3D.traverse(mesh => {
            const atom = mesh.userData && mesh.userData.fkcAtom;
            if(atom?.siteOccupants){
              atom.siteOccupants.forEach(site=>colors.set(site.element,F.CIF.elements[site.element].color));
              return;
            }
            const symbol = atom?.element;
            if (symbol && !colors.has(symbol)) {
              const labels = this.el.components["fkc-atom-labels"];
              const material = labels && labels.active && labels.active.mesh === mesh
                ? labels.originalMaterial : mesh.material;
              colors.set(symbol, "#" + material.color.getHexString());
            }
          });
          // Kompakte Legende; für viele Elemente wird eine eigene Seite nötig.
          let x = 28;
          for (const [element, color] of colors) {
            if (x > 680) { x = 28; y += 48; }
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(x + 22, y + 22, 22, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = F.HandMenu.legendInk(color);
            ctx.font = "bold 24px Arial";
            ctx.textAlign = "center";
            ctx.fillText(element, x + 22, y + 30, 38);
            ctx.textAlign = "left";
            x += 58;
          }
        } else text(chapter?.phase === "mirror" ? "BF₃ · B: Bor, F: Fluor" : "GLB: keine verlässliche Elementzuordnung.", false);
        y += 48;
        // Nur Kurzinfo auf derselben Fläche; ausführlicher bestehender Modelltext
        // bleibt im bisherigen Haupt-/Browsermenü verfügbar.
        if (structure) text(structure.atoms[0]?.cellWeight !== undefined
          ? `${structure.atoms.length} sichtbar · ${structure.cellAtomCount} pro Zelle`
          : structure.spaceGroup.name + " · " + structure.atoms.length + " Atome", false);
        }
      }
      const modeIndex = this.buttons.length;
      const modePressed = this.pressedIndex === modeIndex;
      ctx.fillStyle = painting ? "#ffe083" : "#b9dcc4";
      if (this.hoverIndex === modeIndex) ctx.fillStyle = "#fff0b8";
      ctx.fillRect(546, 14 + (modePressed ? 4 : 0), 106, 54);
      ctx.fillStyle = textInk;
      ctx.font = "24px Arial";
      if (!drawing || chapter?.phase === "mirror") {
        // Pinsel aus Canvas-Pfaden statt geräteabhängigem Emoji.
        ctx.save(); ctx.translate(565, 47 + (modePressed ? 4 : 0));
        ctx.strokeStyle = "#264a36"; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-2,1); ctx.lineTo(13,-18); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(-5,5,5,8,0.55,0,2*Math.PI); ctx.fill(); ctx.restore();
        ctx.fillText("Pinsel",586,49,60); outlineCue("mirror:menu",546,14,106,54);
      } else ctx.fillText("Modell", 552, 49 + (modePressed ? 4 : 0), 91);
      if(!roomDrawing)this.buttons.push({x: 546, y: 14, w: 106, h: 58, label: "tool-mode", action: () => {
        if(this.page==="starts")F.StructureAnalysis?.cancel();
        if (chapter?.phase === "mirror") {this.page="model";chapter.mirror.menu();}
        else if(drawing){F.Draw.setMode("laser");this.page="model";}
        else this.page="draw";
      }});
      // Eigenständiger Headerbutton, kein zusätzlicher Platz in Werkzeugzeilen.
      const gearIndex = this.buttons.length;
      const gearPressed = this.pressedIndex === gearIndex;
      ctx.fillStyle = gearPressed ? "#f3bcbc" : this.hoverIndex === gearIndex ? "#fff0b8" : "#d5e2d9";
      ctx.fillRect(664, 14 + (gearPressed ? 4 : 0), 76, 54);
      ctx.fillStyle = textInk;
      ctx.font = "38px Arial";
      ctx.fillText("⚙", 681, 55 + (gearPressed ? 4 : 0));
      if (locked) {ctx.fillStyle="rgba(185,185,185,0.68)";ctx.fillRect(664,14,76,58);}
      else this.buttons.push({x: 664, y: 14, w: 76, h: 58, action: () => {
        if(this.page==="starts")F.StructureAnalysis?.cancel();
        this.returnPage=drawing?"draw":this.page==="starts"?"shells":this.page || "model";this.page = "settings";
      }});
      this.texture.needsUpdate = true;
    },

    remove: function () {
      this.hide();
      this.el.removeEventListener("exit-vr", this.exit);
      this.root.remove();
      this.geometry.dispose();
      this.material.dispose();
      this.texture.dispose();
      this.cursorGeometry.dispose();
      this.cursorMaterial.dispose();
      F.invalidateHits();
    }
  });
})(window.FKCVR);