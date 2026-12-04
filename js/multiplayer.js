"use strict";

(function (F) {
  const T = AFRAME.THREE;
  const pack = (p, q) => [p.x, p.y, p.z, q.x, q.y, q.z, q.w];
  const fields = ["form", "color", "style"];
  function pointing(scene) {
    if (F.Menu?.opened || F.HandMenu?.opened || F.Tutorial?.active || F.Draw?.mode === "paint") return null;
    const hand = document.getElementById(F.HandMenu.laserHand() + "Hand");
    const tools = hand?.components["fkc-controller"];
    const hit = tools?.hit;
    if (!tools?.source || !tools.line?.visible || !hit || !scene.contains(hit.el)) return null;
    if (!(hit.type === "model" && hit.el.modelReady) &&
        !(F.app?.currentId === "vorlesung-5" && hit.mesh?.userData?.fkcTeachingPointer)) return null;
    const {origin, hit: {point}} = tools;
    return [origin.x, origin.y, origin.z, point.x, point.y, point.z];
  }

  function viewerRay() {
    const tools=document.getElementById(F.HandMenu.laserHand()+"Hand")?.components?.["fkc-controller"];
    if(!tools?.source||!tools.line?.visible||F.Menu?.opened)return null;
    const end=tools.hit?.point || tools.endpoint;
    return end?[...tools.origin.toArray(),...end.toArray()]:null;
  }

  AFRAME.registerComponent("fkc-multiplayer", {
    init() {
      this.avatars = new Map();
      this.inkDisplays = new Map();
      this.models = new Map();
      this.grips = new Map();
      this.variantRequests = new Map();
      this.appliedVariants = new WeakMap();
      this.position = new T.Vector3();
      this.quaternion = new T.Quaternion();
      this.rigRotation = new T.Quaternion();
      this.urlInput = document.getElementById("multiplayer-url");
      this.codeInput = document.getElementById("multiplayer-code");
      // Chromium (including Pico Browser) can mask a non-login field. Keep
      // password masking in other browsers with the native password input.
      if(window.CSS?.supports?.("-webkit-text-security", "disc")) {
        this.codeInput.style.setProperty("-webkit-text-security", "disc");
        this.codeInput.type = "text";
      }
      this.button = document.getElementById("multiplayer-toggle");
      this.single = document.getElementById("single-entry");
      this.status = document.getElementById("multiplayer-status");
      this.availability = document.getElementById("multiplayer-availability");
      this.turn = document.getElementById("multiplayer-preview-turn");
      this.dice = document.getElementById("multiplayer-randomize");
      this.inputs = Object.fromEntries(["name", ...fields].map(key => [key, document.getElementById("multiplayer-" + key)]));
      if(document.createElement){
        const {formGroups,styleGroups,colorNames}=F.AvatarProfile;
        const fill=(select,groups)=>{
          const selected=select.value;
          for(const [label,items] of Object.entries(groups)){
            const group=document.createElement("optgroup");group.label=label;
            for(const [value,text] of Object.entries(items)){
              const option=document.createElement("option");option.value=value;option.textContent=text;group.appendChild(option);
            }
            select.appendChild(group);
          }
          if(selected)select.value=selected;
        };
        fill(this.inputs.form,formGroups);fill(this.inputs.style,styleGroups);fill(this.inputs.color,{"Farben":colorNames});
      }
      this.urlInput.value = new URLSearchParams(window.location.search).get("multiplayer") ||
        "https://fkc-vr-multiplayer.onrender.com";
      this.toggle = async () => {
        if(this.endpoint)return this.leave();
        await this.join();
        if(this.endpoint)await F.BrowserVR?.start();
      };
      this.enterSingle = () => {
        if(this.endpoint||this.accessRequest)this.leave();
        this.codeInput.value="";
        this.status.textContent="Einzelmodus · am PC direkt erkunden oder VR starten.";
        F.BrowserVR?.start();
      };
      this.single?.addEventListener("click",this.enterSingle);
      this.exit = () => { if (this.endpoint) this.leave(); };
      this.refresh = () => {
        this.dice.disabled = Boolean(this.endpoint || this.accessRequest);
        this.drawPreview();
      };
      this.changed = () => this.drawPreview();
      this.rotatePreview = () => { this.previewBack = !this.previewBack; this.drawPreview(); };
      this.roll = () => this.randomizeAvatar();
      this.codeKey = event => { if (event.key === "Enter" && !event.repeat && !this.endpoint) this.toggle(); };
      this.serverChanged = () => this.leave();
      this.turn.addEventListener("click", this.rotatePreview);
      this.dice.addEventListener("click", this.roll);
      this.urlInput.addEventListener("input", this.serverChanged);
      this.codeInput.addEventListener("keydown", this.codeKey);
      Object.values(this.inputs).forEach(input => input.addEventListener("input", this.changed));
      if(!this.inputs.name.value&&F.AvatarProfile.randomAnimal){
        const profile=F.AvatarProfile.randomAnimal();
        for(const key of ["name",...fields])this.inputs[key].value=profile[key];
      }
      this.refresh();
      this.button.addEventListener("click", this.toggle);
      this.el.addEventListener("exit-vr", this.exit);
    },

    serverURL(path) {
      const url = new URL(this.urlInput.value.trim());
      const local = ["localhost", "127.0.0.1"].includes(url.hostname);
      if (url.username || url.password || !(url.protocol === "https:" || local && url.protocol === "http:")) throw new Error();
      return new URL(path, url).href;
    },

    entryCredentials() {
      const leaderCode=this.codeInput.value.trim();
      const code=window.FKCRoomAccess?.code();
      return code ? (leaderCode ? {code,leaderCode} : {code}) : null;
    },

    async join() {
      if (this.accessRequest || this.endpoint || this.el.is("vr-mode")) return;
      const credentials=this.entryCredentials();
      if (!credentials) { this.status.textContent = "Bitte die Seite neu laden und den Raum freischalten."; return; }
      let endpoint;
      try { endpoint = this.serverURL("/presence"); }
      catch { this.status.textContent = "Bitte eine gültige HTTPS-Serveradresse eingeben."; return; }
      const room = F.app?.currentId;
      if (!/^(welcome|vorlesung-[1-8]|team-[ab])$/.test(room || "")) {
        this.status.textContent = "Bitte zuerst einen gemeinsam nutzbaren Raum auswählen.";
        return;
      }
      const request = new AbortController();
      const timer = setTimeout(() => request.abort(), 70000); // Render Free kann beim ersten Zugriff aufwachen.
      this.accessRequest = request;
      this.button.disabled = this.dice.disabled = this.codeInput.disabled = true;
      this.status.textContent = "Zugang wird geprüft … Falls Render schläft, kann das etwa eine Minute dauern.";
      let feedback = "Einzelmodus", adjusted = false;
      try {
        const post = (path, data) => fetch(new URL(path, endpoint).href, {method: "POST", signal: request.signal,
          redirect: "error", headers: {"Content-Type": "application/json"}, body: JSON.stringify(data)});
        const response = await post("/access", credentials);
        if (this.accessRequest !== request) return;
        if (response.status === 401 || response.status === 429) {
          feedback = response.status === 401 ? (credentials.leaderCode?"Leitungspasswort oder Raumpasswort falsch.":"Raumpasswort stimmt nicht mit der Serverkonfiguration überein.") :
            "Zu viele Codeversuche. Bitte eine Minute warten.";
          return;
        }
        if (!response.ok) throw new Error();
        const {accessToken,leader} = await response.json();
        if (this.accessRequest !== request) return;
        if (typeof accessToken !== "string" || !accessToken) throw new Error();
        this.accessToken = accessToken;
        this.leader=leader===true;
        this.accessEndpoint = endpoint;
        this.codeInput.value = "";
        this.status.textContent = "Zugang bestätigt. Avatar-Auswahl wird geprüft …";
        const eligible = await post("/availability", {room, accessToken});
        if (!eligible.ok) throw new Error();
        const {available} = await eligible.json();
        if (this.accessRequest !== request) return;
        if (F.app?.currentId !== room || this.el.is("vr-mode")) {
          feedback = "Raum oder VR-Modus gewechselt. Bitte den Beitritt im Browser erneut starten.";
          return;
        }
        if (!fields.every(key => Array.isArray(available?.[key]))) throw new Error();
        if (fields.some(key => available[key].length === 0)) {
          feedback = "Der Raum ist voll. Bitte später erneut beitreten.";
          return;
        }
        for (const key of fields) {
          const input = this.inputs[key];
          if (!available[key].includes(input.value)) {
            const animals=F.AvatarProfile.animals;
            const previous=key==="form"?animals?.[input.value]:null;
            input.value = previous ? (available[key].find(value=>animals[value]) || available[key][0]) : available[key][0];
            if(previous && animals[input.value] && this.inputs.name.value.startsWith(previous+" · "))
              this.inputs.name.value=animals[input.value]+this.inputs.name.value.slice(previous.length);
            adjusted = true;
          }
        }
        this.profile = this.readProfile();
        Object.values(this.inputs).forEach(input => { input.disabled = true; });
        this.endpoint = endpoint;
        this.button.textContent = "Multiplayer ausschalten";
        this.availability.textContent = adjusted ? "Belegte Avatar-Merkmale wurden durch freie ersetzt." : "Dein Avatar ist für den VR-Beitritt ausgewählt.";
        this.status.textContent = this.leader ? "✓ Lehrleitung bestätigt – jetzt VR starten." : "✓ Zugang bestätigt. Multiplayer aktiviert – jetzt VR starten.";
        this.drawPreview();
      } catch {
        feedback = "Multiplayer nicht erreichbar. Serveradresse und aktuellen Render-Deploy prüfen; dann erneut versuchen.";
      } finally {
        clearTimeout(timer);
        if (this.accessRequest === request) {
          this.accessRequest = null;
          this.button.disabled = false;
          if (!this.endpoint) {
            if (this.accessToken) this.leave();
            this.codeInput.disabled = this.dice.disabled = false;
            this.status.textContent = feedback;
          }
        }
      }
    },

    readProfile() {
      return F.AvatarProfile.normalize(Object.fromEntries(Object.entries(this.inputs).map(([key, input]) => [key, input.value])));
    },

    randomizeAvatar() {
      if (this.dice.disabled || this.endpoint) return;
      if(F.AvatarProfile.randomAnimal){
        const profile=F.AvatarProfile.randomAnimal(this.inputs.form.value);
        for(const key of ["name",...fields])this.inputs[key].value=profile[key];
        this.drawPreview();return;
      }
      const options = fields.map(key => Array.from(this.inputs[key].options).filter(option => !option.disabled).map(option => option.value));
      if (options.some(values => !values.length)) return;
      const current = fields.map(key => this.inputs[key].value);
      const alternatives = [];
      for (const form of options[0]) for (const color of options[1]) for (const style of options[2]) {
        const candidate = [form, color, style];
        if (candidate.some((value, i) => value !== current[i])) alternatives.push(candidate);
      }
      if (!alternatives.length) return;
      const selected = alternatives[Math.floor(Math.random() * alternatives.length)];
      fields.forEach((key, i) => { this.inputs[key].value = selected[i]; });
      this.drawPreview();
    },

    drawPreview() {
      if (this.el.is("vr-mode")) return;
      const profile = this.readProfile();
      const key = JSON.stringify([profile, this.previewBack]);
      if (key === this.previewKey) return;
      try {
        if (!this.preview) {
          const canvas = document.getElementById("multiplayer-preview");
          const renderer = new T.WebGLRenderer({canvas, antialias: true});
          renderer.setSize(208, 176, false);
          const scene = new T.Scene();
          scene.background = new T.Color("#e6eee9");
          scene.add(new T.HemisphereLight("#ffffff", "#73877b", 1.5));
          const light = new T.DirectionalLight("#ffffff", 1.3);
          light.position.set(1, 2, -2);
          scene.add(light);
          const camera = new T.PerspectiveCamera(39, 208 / 176, 0.01, 10);
          this.preview = {renderer, scene, camera};
        }
        const {renderer, scene, camera} = this.preview;
        this.preview.avatar?.dispose();
        this.preview.avatar = F.AvatarModels.build("preview", profile);
        const avatar = this.preview.avatar;
        scene.add(avatar.group);
        const animal=Object.hasOwn(F.AvatarProfile.animals,profile.form);
        avatar.left.visible = avatar.right.visible = !animal;
        if(!animal){
          avatar.left.position.set(-.23,-.56,-.09);
          avatar.right.position.set(.23,-.56,-.09);
          avatar.setHands(F.AvatarModels.showsHands());
          avatar.updateArms(F.AvatarModels.showsHands());
        }
        camera.position.set(this.previewBack ? 0.35 : -0.35, 0.04, this.previewBack ? 1.52 : -1.52);
        camera.lookAt(0, -0.19, 0);
        renderer.render(scene, camera);
      } catch {
        this.turn.disabled = true;
        document.getElementById("multiplayer-preview-caption").textContent = "3D-Vorschau auf diesem Gerät nicht verfügbar.";
      }
      this.previewKey = key;
    },

    clearPresence(endSession = false) {
      this.clearModels();
      this.variantRequests.clear();
      this.appliedVariants = new WeakMap();
      this.request?.abort();
      this.request = null;
      if (this.accessEndpoint && this.accessToken && (endSession || this.token)) {
        fetch(this.accessEndpoint, {method: "POST", redirect: "error", headers: {"Content-Type": "application/json"},
          body: JSON.stringify({accessToken: this.accessToken, token: this.token, leave: true, endSession}), keepalive: true}).catch(() => {});
      }
      this.token = null;
      this.policy=null;
      this.room = null;
      this.showPeers([]);
    },

    sharesModel(root) {
      return !!((this.spectating || this.endpoint && this.self && this.el.is("vr-mode")) && !F.Tutorial?.active &&
        F.app?.currentId !== F.StructureRoom?.config.id &&
        root.id.startsWith(F.app?.currentId + "-model-"));
    },

    requestVariant(root, variant) {
      if (!this.endpoint || !this.el.is("vr-mode") || F.Tutorial?.active ||
          F.app?.currentId === F.StructureRoom?.config.id ||
          !root.id.startsWith(F.app?.currentId + "-model-")) return false;
      if (this.room && this.room !== F.app.currentId) {
        F.Menu.notify("Bitte warten, bis der gemeinsame Raum verbunden ist.");
        return true;
      }
      const owner = this.models.get(root.id)?.owner;
      if (owner && owner !== this.self) {
        F.Menu.notify("Das Modell wird gerade von jemand anderem gehalten.");
        return true;
      }
      this.variantRequests.set(root.id, {model: root.id, variant});
      this.appliedVariants.delete(root);
      return true;
    },

    clearModels() {
      F.SharedInk?.sync(this.inkDisplays, [], this.room);
      this.remoteAnnotations = [];
      this.displayAnnotations();
      if (this.ownedRoot) F.releaseModel(this.ownedRoot);
      this.ownedRoot = null;
      this.self = null;
      this.models.clear();
      this.grips.clear();
    },

    displayAnnotations() {
      if (!this.remoteAnnotations?.length && !this.annotationsShown) return;
      const entries = (this.endpoint || this.spectating) && !F.Tutorial?.active && this.room === F.app?.currentId
        ? F.SharedAnnotations.resolve(this.remoteAnnotations || [], this.room, id => document.getElementById(id)) : new Map();
      const labels = this.el.components?.["fkc-atom-labels"];
      const measurements = this.el.components?.["fkc-measurements"];
      const pins = new Map();
      for (const [key, entry] of entries) if (entry.measurementMode === "pin") {
        pins.set(entry.meshes[0], entry.root);
        entries.delete(key);
      }
      if (labels) labels.sharedPins = pins;
      measurements?.updateShared(entries);
      this.annotationsShown = pins.size > 0 || entries.size > 0;
    },

    grab(root, grabber, pulling) {
      if (!this.sharesModel(root)) {
        if (!this.endpoint || !this.el.is("vr-mode") || F.Tutorial?.active ||
            F.app?.currentId === F.StructureRoom?.config.id ||
            !root.id.startsWith(F.app?.currentId + "-model-")) return false;
        F.setStatus("Gemeinsame Modelle noch nicht verbunden. Bitte erneut versuchen.");
        return true;
      }
      const owner = this.models.get(root.id)?.owner;
      if ((owner && owner !== this.self) || (this.ownedRoot && this.ownedRoot !== root) ||
          [...this.grips.values()].some(intent => intent.root !== root)) {
        F.setStatus("Modell wird bereits gehalten. Loslassen und erneut greifen.");
        return true;
      }
      this.grips.set(grabber, {root, pulling});
      this.startGrantedGrips();
      return true;
    },

    startGrantedGrips() {
      for (const [grabber, {root, pulling}] of this.grips) {
        if (!root.isConnected) { this.grips.delete(grabber); continue; }
        const owner = this.models.get(root.id)?.owner;
        if (!owner) continue;
        this.grips.delete(grabber);
        if (owner !== this.self) {
          F.setStatus("Modell wird bereits von jemand anderem gehalten.");
          continue;
        }
        this.ownedRoot = root;
        if (F.Menu?.opened) continue;
        if (pulling) { grabber.pulling = root; grabber.pullTime = 0; F.selectModel(root); }
        else if (root.components["fkc-manipulable"].start(grabber.el)) grabber.grabbed = root;
      }
    },

    modelCommand() {
      const pending = this.grips.values().next().value?.root;
      const root = this.ownedRoot || pending;
      if (!root?.isConnected) return undefined;
      const body = root.querySelector(".manip-body").object3D;
      const moving = this.ownedRoot && (pending || Array.from(this.el.querySelectorAll("[fkc-grabber]"))
        .some(hand => {
          const g = hand.components["fkc-grabber"];
          return g && (g.grabbed === root || g.pulling === root);
        }));
      return {model: root.id, action: this.ownedRoot ? (moving ? "move" : "release") : "grab",
        transform: [...root.object3D.position.toArray(), ...root.object3D.quaternion.toArray(),
          ...body.quaternion.toArray(), Math.min(10, body.scale.x)]};
    },

    receiveModels(result) {
      if (!Array.isArray(result.models) || !result.self) {
        this.clearModels();
        return;
      }
      this.self = result.self;
      this.models = new Map(result.models.map(model => [model.model, model]));
      if (this.ownedRoot && this.models.get(this.ownedRoot.id)?.owner !== this.self) {
        F.releaseModel(this.ownedRoot);
        this.ownedRoot = null;
      }
      for (const model of result.models) {
        const root = document.getElementById(model.model);
        if (!root?.modelReady || !this.sharesModel(root)) continue;
        if (model.variant && root.fkcVariants?.some(option => option.id === model.variant) &&
            !this.variantRequests.has(root.id) && this.appliedVariants.get(root) !== model.variant) {
          this.appliedVariants.set(root, model.variant);
          if (root.fkcVariantId !== model.variant && root.fkcPendingVisual?.dataset.variantId !== model.variant) {
            F.switchVariant(root, model.variant, true);
          } else if (root.fkcVariantId === model.variant && root.fkcPendingVisual &&
              root.fkcPendingVisual.dataset.variantId !== model.variant) {
            root.fkcPendingVisual.remove();
            root.fkcPendingVisual = null;
          }
        }
        if (!model.transform || (model.owner === this.self && root === this.ownedRoot)) continue;
        const body = root.querySelector(".manip-body").object3D;
        root.object3D.position.fromArray(model.transform);
        root.object3D.quaternion.fromArray(model.transform, 3);
        body.quaternion.fromArray(model.transform, 7);
        body.scale.setScalar(model.transform[11]);
        root.object3D.updateWorldMatrix(true, true);
      }
      this.startGrantedGrips();
    },

    leave() {
      this.accessRequest?.abort(); this.accessRequest = null;
      this.clearPresence(true);
      this.accessToken = this.accessEndpoint = null;
      this.leader=false;
      this.codeInput.value = "";
      this.codeInput.disabled = this.button.disabled = false;
      Object.values(this.inputs).forEach(input => { input.disabled = false; });
      this.endpoint = null;
      this.button.textContent = "Multiplayer";
      this.status.textContent = "Einzelmodus";
      this.availability.textContent = "Avatar bei Bedarf ändern und gemeinsam beitreten.";
      this.refresh();
    },

    expiredAccess() {
      this.leave();
      this.status.textContent = "Multiplayer-Zugang abgelaufen. Bitte mit dem Code erneut beitreten.";
      this.availability.textContent = this.status.textContent;
    },

    showPeers(peers, followed = null) {
      const visible = new Set();
      for (const peer of peers) {
        visible.add(peer.id);
        const profile = F.AvatarProfile.normalize(peer.profile);
        if(peer.leader)profile.name=`${profile.name||"Lehrleitung"}${profile.name?" · Lehrleitung":""}`;
        const profileKey = JSON.stringify(profile);
        if (this.avatars.get(peer.id)?.profileKey !== profileKey) {
          this.avatars.get(peer.id)?.dispose();
          const avatar = F.AvatarModels.build(peer.id, profile);
          const geometry = new T.BufferGeometry();
          geometry.setAttribute("position", new T.BufferAttribute(new Float32Array(6), 3));
          const material = new T.LineBasicMaterial({color: profile.color || "#31749b", depthWrite: false});
          const beam = new T.Line(geometry, material);
          beam.frustumCulled = false;
          beam.visible = false;
          beam.raycast = function () {};
          const dot = new T.Mesh(new T.SphereGeometry(0.013, 12, 8),
            new T.MeshBasicMaterial({color: profile.color || "#31749b"}));
          dot.visible = false;
          dot.raycast = function () {};
          avatar.group.add(beam, dot);
          const dispose = avatar.dispose;
          avatar.dispose = () => { dispose(); geometry.dispose(); material.dispose(); dot.geometry.dispose(); dot.material.dispose(); };
          avatar.beam = beam;
          avatar.dot = dot;
          avatar.profileKey = profileKey;
          this.el.object3D.add(avatar.group);
          this.avatars.set(peer.id, avatar);
        }
        const avatar = this.avatars.get(peer.id);
        for (const key of ["head", "left", "right"]) {
          const value = peer[key];
          const object = avatar[key];
          object.visible = !!value;
          if (!value) continue;
          object.position.set(value[0], value[1], value[2]);
          object.quaternion.set(value[3], value[4], value[5], value[6]);
        }
        avatar.body.position.copy(avatar.head.position);
        avatar.head.visible = peer.id !== followed;
        avatar.body.visible = peer.id !== followed;
        this.position.set(0, 0, -1).applyQuaternion(avatar.head.quaternion);
        if (Math.hypot(this.position.x, this.position.z) > 0.01) {
          avatar.body.rotation.y = Math.atan2(-this.position.x, -this.position.z);
        }
        avatar.setHands(peer.hands === true);
        avatar.updateArms(peer.hands === true);
        const ray = peer.pointing;
        avatar.beam.visible = avatar.dot.visible = Array.isArray(ray) && ray.length === 6 && ray.every(Number.isFinite);
        if (avatar.beam.visible) {
          const lecture = this.room === "vorlesung-5";
          const presenter = peer.id===followed;
          avatar.dot.scale.setScalar(lecture || presenter ? 2.5 : 1);
          avatar.dot.material.color.set(lecture || presenter ? "#ffe26b" : profile.color || "#31749b");
          avatar.beam.material.color.set(lecture || presenter ? "#ffe26b" : profile.color || "#31749b");
          avatar.dot.material.depthTest = !(presenter && (peer.handMenu || peer.tutorial));
          avatar.dot.material.transparent = !avatar.dot.material.depthTest;
          avatar.dot.renderOrder = presenter ? 10020 : 0;
          const position = avatar.beam.geometry.attributes.position;
          position.array.set(ray);
          position.needsUpdate = true;
          avatar.dot.position.set(ray[3], ray[4], ray[5]);
          // Minimal vor der Oberfläche, damit die Kugel nicht darin versinkt.
          this.position.set(ray[0] - ray[3], ray[1] - ray[4], ray[2] - ray[5]).normalize();
          avatar.dot.position.addScaledVector(this.position, lecture ? 0.027 : 0.008);
        }
      }
      for (const [id, avatar] of this.avatars) if (!visible.has(id)) {
        avatar.dispose(); this.avatars.delete(id);
      }
    },

    viewerPanel(object, canvas, time, strokes=[], revision=null) {
      if(!object?.visible||!canvas)return null;
      this.panelSnapshots ||= new WeakMap();
      let cache=this.panelSnapshots.get(canvas);
      if(!cache||(revision===null?time>=cache.next:revision!==cache.revision)){
        const thumb=this.panelThumb ||= document.createElement("canvas");
        let image=null;
        for(const width of [520,420,328,260,196,150,112]){
          thumb.width=width;thumb.height=Math.round(width*canvas.height/canvas.width);
          const ctx=thumb.getContext("2d");ctx.imageSmoothingQuality="high";
          ctx.drawImage(canvas,0,0,thumb.width,thumb.height);
          ctx.lineWidth=2;ctx.lineCap="round";
          for(const stroke of strokes){
            ctx.strokeStyle=stroke.color||"#365c78";ctx.beginPath();
            if(stroke.points.length===1){const [x,y]=stroke.points[0];ctx.fillStyle=ctx.strokeStyle;
              ctx.arc(x*thumb.width,(1-y)*thumb.height,2,0,2*Math.PI);ctx.fill();continue;}
            stroke.points.forEach(([x,y],i)=>{if(i)ctx.lineTo(x*thumb.width,(1-y)*thumb.height);else ctx.moveTo(x*thumb.width,(1-y)*thumb.height);});
            ctx.stroke();
          }
          if(this.panelWebP!==false){
            const webp=thumb.toDataURL("image/webp",.72);
            this.panelWebP=webp.startsWith("data:image/webp;base64,");
            if(this.panelWebP&&webp.length<=7600){image=webp;break;}
          }
          // Browsers without WebP encoding return PNG; retain a JPEG fallback.
          if(!this.panelWebP||width<=196){
            const jpeg=thumb.toDataURL("image/jpeg",width<=150?.40:.62);
            if(jpeg.length<=7600&&jpeg.startsWith("data:image/jpeg;base64,")){image=jpeg;break;}
          }
        }
        cache={image,next:time+400,revision};this.panelSnapshots.set(canvas,cache);
      }
      return cache.image ? {pose:pack(object.getWorldPosition(this.position),object.getWorldQuaternion(this.quaternion)),
        image:cache.image,scale:object.scale.x} : null;
    },

    viewerTutorial(time) {
      const t=this.el.components["fkc-tutorial"];
      if(!F.Tutorial?.active||!t?.phase)return null;
      const root=t.phase==="mirror"?t.mirror?.root:t.target;
      const body=root?.querySelector(".manip-body")?.object3D;
      const b=t.animation?.state;
      return {phase:t.phase,board:this.viewerPanel(t.board.object3D,t.canvas,time,[],t.spectatorBoardRevision ?? null),
        drawing:this.viewerPanel(t.mirror?.board.object3D,t.mirror?.canvas,time,t.mirror?.spectatorStrokes?.()),
        model:body?pack(body.getWorldPosition(this.position),body.getWorldQuaternion(this.quaternion)):null,
        scale:body?.scale.x,variant:root?.fkcVariantId,hideH:root?.fkcHideHydrogen,
        bragg:b?{source:b.source,angle:b.angle,time:b.time}:null};
    },

    async update(data, request) {
      const timeout = setTimeout(() => request.abort(), 3500);
      try {
        const response = await fetch(this.endpoint, {method: "POST", signal: request.signal,
          redirect: "error", headers: {"Content-Type": "application/json"},
          body: JSON.stringify({...data, accessToken: this.accessToken, token: this.token, profile: this.profile})});
        if (response.status === 401 && this.request === request) return this.expiredAccess();
        if (response.status === 409 && this.request === request) {
          this.leave();
          this.status.textContent = "Avatarwahl dort nicht frei. VR verlassen und im Multiplayer-Menü neu wählen.";
          return;
        }
        if (!response.ok) throw new Error();
        const result = await response.json();
        if (this.request !== request) return;
        this.token = result.token;
        if(typeof result.leader==="boolean")this.leader=result.leader;
        this.policy=result.policy||null;
        if(F.Teaching?.locked("paint")&&F.Draw?.mode==="paint"&&!F.Tutorial?.active)F.Draw.setMode("laser");
        if(result.summon&&!this.leader&&!F.Tutorial?.active&&this.lastSummon!==result.summon.id){
          F.Menu.close();F.app.changeRoom(result.summon.room);
          if(F.app.currentId===result.summon.room){this.lastSummon=result.summon.id;return;}
        }
        if (data.variantCommand && this.variantRequests.get(data.variantCommand.model) === data.variantCommand) {
          this.variantRequests.delete(data.variantCommand.model);
          const actual = result.models?.find(model => model.model === data.variantCommand.model)?.variant;
          if (actual !== data.variantCommand.variant) F.Menu.notify("Gemeinsamer Ansichtswechsel nicht übernommen.");
        }
        if (result.profile) this.profile = F.AvatarProfile.normalize(result.profile);
        this.showPeers(result.peers);
        this.remoteAnnotations = result.peers.flatMap(peer => F.SharedAnnotations.normalize(peer.annotations, data.room));
        this.receiveModels(result);
        if (data.room === F.app.currentId && !F.Tutorial?.active) F.SharedInk?.sync(this.inkDisplays,result.peers,data.room);
        this.status.textContent = `✓ Multiplayer erfolgreich betreten · ${result.peers.length} weitere Personen im Raum.`;
      } catch {
        if (this.request !== request) return;
        this.clearModels();
        this.showPeers([]);
        this.status.textContent = "Multiplayer nicht erreichbar. Einzelspiel bleibt möglich.";
      } finally {
        clearTimeout(timeout);
        if (this.request === request) this.request = null;
      }
    },

    tick(time) {
      this.displayAnnotations();
      if (!this.endpoint || !this.el.is("vr-mode")) return;
      const room = F.app?.currentId;
      if (!room || room === F.StructureRoom?.config.id || F.app.pendingSpawn) {
        if (this.room) this.clearPresence();
        return;
      }
      if (this.room && this.room !== room) {
        this.clearModels();
        this.variantRequests.clear();
        this.appliedVariants = new WeakMap();
        this.request?.abort();
        this.request = null;
        this.showPeers([]);
        this.room = room;
      }
      const xr = this.el.renderer?.xr;
      const frame = this.el.frame || xr?.getFrame?.();
      const reference = xr?.getReferenceSpace?.();
      const rig = F.getRig()?.object3D;
      if (!reference || !rig || !frame?.getViewerPose) {
        if (this.room) this.clearPresence();
        return;
      }
      if (this.request || time < (this.next || 0)) return;
      const viewer = frame.getViewerPose(reference);
      if (!viewer) { if (this.room) this.clearPresence(); return; }
      // Die Szenenkomponenten können vor dem Spawn-/Höhentick laufen.
      // Vor der Übertragung dieselbe Rig-Höhe wie für die VR-Kamera anwenden.
      F.app.updateVREyeHeight();
      rig.updateWorldMatrix(true, false);
      rig.getWorldQuaternion(this.rigRotation);
      const world = pose => pack(this.position.copy(pose.position).applyMatrix4(rig.matrixWorld),
        this.quaternion.copy(pose.orientation).premultiply(this.rigRotation));
      const data = {room, head: world(viewer.transform), left: null, right: null,
        hands: F.AvatarModels.showsHands(), pointing: pointing(this.el), modelCommand: this.modelCommand(),
        annotations: F.SharedAnnotations.collect(this.el, room),
        ink: F.SharedInk.collect(room),
        variantCommand: this.variantRequests.values().next().value};
      const tutorial=this.viewerTutorial(time), handMenu=this.el.components["fkc-hand-menu"];
      data.tutorial=tutorial;
      data.handMenu=F.HandMenu?.opened?this.viewerPanel(handMenu?.root?.object3D,handMenu?.canvas,time):null;
      data.viewerRay=viewerRay();
      if(tutorial){data.annotations=[];data.ink=[];data.modelCommand=null;data.variantCommand=null;}
      for (const hand of ["left", "right"]) {
        const space = F.getSource(this.el, hand)?.gripSpace;
        const pose = space && frame.getPose(space, reference);
        if (pose) data[hand] = world(pose.transform);
      }
      this.room = room;
      this.next = time + 125;
      this.request = new AbortController();
      this.update(data, this.request);
    },

    remove() {
      this.leave();
      this.urlInput.removeEventListener("input", this.serverChanged);
      this.codeInput.removeEventListener("keydown", this.codeKey);
      this.turn.removeEventListener("click", this.rotatePreview);
      this.dice.removeEventListener("click", this.roll);
      Object.values(this.inputs).forEach(input => input.removeEventListener("input", this.changed));
      this.preview?.avatar?.dispose();
      this.preview?.renderer.dispose();
      this.button.removeEventListener("click", this.toggle);
      this.single?.removeEventListener("click",this.enterSingle);
      this.el.removeEventListener("exit-vr", this.exit);
    }
  });
})(window.FKCVR);