"use strict";

(function (F) {
  const T = AFRAME.THREE;
  const colors = ["#31749b", "#ac406c", "#397d51", "#bd6030", "#7063a8", "#246f71", "#925333"];
  function appearance(id) {
    // Die zufällige Sitzungs-ID ergibt dasselbe Aussehen auf jedem Headset.
    let hash = 2166136261;
    for (const c of id) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
    hash >>>= 0;
    return {color: colors[hash % colors.length], accessory: ["hat", "glasses", "hair"][Math.floor(hash / colors.length) % 3],
      feminine: Boolean((hash ^ (hash >>> 16)) & 1)};
  }

  function feminineLook(profile, fallback) {
    if (["slim", "round", "oval"].includes(profile.form)) return true;
    if (["broad", "tall", "compact"].includes(profile.form)) return false;
    // Für die Standardform bestimmt der Stil den Look, damit Vorschau und Raum übereinstimmen.
    return profile.form === "classic" && profile.style ?
      ["hat", "glasses", "hair", "crown", "none"].includes(profile.style) : fallback;
  }

  function parts() {
    const geometries = [], materials = [];
    const material = color => {
      const value = new T.MeshStandardMaterial({color, roughness: 0.8});
      materials.push(value);
      return value;
    };
    const mesh = (parent, geometry, mat, position, scale) => {
      geometries.push(geometry);
      const object = new T.Mesh(geometry, mat);
      object.position.set(...position);
      if (scale) object.scale.set(...scale);
      object.raycast = function () {};
      parent.add(object);
      return object;
    };
    const oval = (parent, mat, position, scale) => mesh(parent, new T.SphereGeometry(1, 16, 12), mat, position, scale);
    return {material, mesh, oval, dispose() {
      geometries.forEach(g => g.dispose());
      materials.forEach(m => m.dispose());
    }};
  }

  function hand(side, color = "#d6e5df") {
    const p = parts();
    const group = new T.Group();
    const mat = p.material(color);
    const mirror = side === "left" ? -1 : 1;
    p.oval(group, mat, [0, 0, 0.012], [0.032, 0.022, 0.043]);
    p.oval(group, mat, [-mirror * 0.029, 0.006, -0.005], [0.013, 0.015, 0.023]);
    p.oval(group, mat, [-mirror * 0.017, 0.003, -0.058], [0.010, 0.010, 0.041]);
    for (let i = 0; i < 3; i++) p.oval(group, mat, [mirror * (-0.001 + 0.012 * i), -0.008, -0.022], [0.009, 0.013, 0.020 - 0.002 * i]);
    return {group, dispose: p.dispose};
  }

  const furColors={fox:"#c46b36",rabbit:"#b7a38d",cat:"#d49f52",bear:"#85553a",owl:"#876746",panda:"#ece9e0",
    mouse:"#b19083",penguin:"#253749",koala:"#8c9ba5",dog:"#ac7953",deer:"#a77348",elephant:"#8496a5",
    zebra:"#e9e5db",tiger:"#cf8132",raccoon:"#858781",frog:"#6b9e48",crocodile:"#567754"};
  function animalHead(p,head,form,fur,dark){
    const cream=p.material("#f0e2cb"), inner=p.material("#d39689");
    const skull=p.oval(head,fur,[0,-.025,.032],[.105,.107,.094]);skull.name=`animal-${form}`;
    for(const side of [-1,1]){
      if(["owl","panda","penguin","raccoon"].includes(form))p.oval(head,["panda","raccoon"].includes(form)?dark:cream,[side*.042,.004,-.052],[.039,.041,.019]);
      if(form==="frog")p.oval(head,fur,[side*.057,.048,-.044],[.032,.037,.028]);
      p.oval(head,["panda","raccoon"].includes(form)?cream:dark,form==="frog"?[side*.057,.051,-.069]:[side*.042,.007,-.069],[.012,.015,.009]);
      if(form==="rabbit"){
        p.oval(head,fur,[side*.063,.149,.029],[.024,.085,.025]);
        p.oval(head,inner,[side*.063,.155,.007],[.013,.062,.007]);
      }else if(["fox","cat","zebra","deer"].includes(form)){
        const ear=p.mesh(head,new T.CylinderGeometry(0,.039,.086,4),fur,[side*.073,.092,.031]);ear.rotation.z=side*-.18;
      }else if(form==="dog"||form==="elephant"){
        const ear=p.oval(head,fur,[side*.10,-.006,.035],form==="elephant"?[.062,.084,.021]:[.029,.068,.028]);ear.rotation.z=side*.24;
      }else if(!["owl","penguin","frog","crocodile"].includes(form)){
        const ear=form==="mouse"||form==="koala"?.047:.036;
        p.oval(head,form==="panda"?dark:fur,[side*.083,.067,.039],[ear,ear,.026]);
        if(form==="mouse")p.oval(head,inner,[side*.083,.067,.017],[.031,.031,.010]);
      }
    }
    if(form==="owl"||form==="penguin")p.oval(head,p.material("#d5a744"),[0,-.030,-.068],[.014,.025,.019]);
    else if(form==="koala")p.oval(head,dark,[0,-.027,-.058],[.022,.036,.021]);
    else if(form==="elephant")p.oval(head,fur,[0,-.074,-.098],[.026,.069,.027]).rotation.x=.32;
    else if(form==="crocodile"){
      p.oval(head,fur,[0,-.045,-.104],[.069,.030,.080]);
      p.oval(head,cream,[0,-.065,-.100],[.059,.015,.069]);
    }else if(form==="frog")p.oval(head,dark,[0,-.048,-.056],[.051,.007,.022]);
    else{
      p.oval(head,cream,[0,-.052,-.059],[.057,.036,form==="fox"?.052:.026]);
      p.oval(head,dark,[0,-.039,form==="fox"?-.108:-.081],[.016,.010,.010]);
    }
    if(form==="tiger"||form==="zebra")for(let i=-1;i<=1;i++){
      const stripe=p.mesh(head,new T.SphereGeometry(1,8,6),dark,[i*.027,.049,-.048],[.009,.026,.011]);
      stripe.rotation.z=i*.32;
    }
  }

  function animalBody(p,body,form,fur,dark){
    const cream=p.material("#f0e2cb");
    const [w,h,d]=({fox:[.145,.202,.103], rabbit:[.137,.200,.106], cat:[.137,.184,.106],
      bear:[.181,.198,.128], owl:[.147,.169,.117], panda:[.178,.192,.129],
      mouse:[.119,.155,.097], penguin:[.143,.203,.112], koala:[.161,.183,.124], dog:[.149,.192,.109],
      deer:[.134,.218,.095],elephant:[.185,.20,.128],zebra:[.143,.214,.105],tiger:[.166,.201,.115],
      raccoon:[.149,.182,.111],frog:[.159,.151,.104],crocodile:[.146,.179,.119]})[form];
    // One low-poly oval per body part; no skins, textures or animated tails.
    const oval=(name,mat,position,scale)=>{
      const mesh=p.mesh(body,new T.SphereGeometry(1,10,8),mat,position,scale);
      mesh.name=name;return mesh;
    };
    oval("animal-torso",fur,[0,-.34,.065],[w,h,d]);
    oval("animal-belly",cream,[0,-.34,.065-d*.65],[w*.65,h*.74,d*.40]);
    const wing=form==="penguin"||form==="owl", limb=form==="panda"?dark:fur;
    for(const sign of [-1,1]){
      const paw=oval(wing?"animal-wing":"animal-paw",limb,[sign*w*.92,-.32,.055],
        [wing?.041:.052,wing?.125:.086,wing?.029:.046]);
      paw.rotation.z=sign*.27;
    }
    const tail=({fox:[.048,.049,.142,-.47],cat:[.020,.020,.139,.61],mouse:[.010,.010,.126,.41],
      rabbit:[.041,.039,.047,0],bear:[.033,.031,.042,0],owl:[.037,.031,.063,.48],
      panda:[.036,.032,.044,0],penguin:[.039,.027,.060,.30],dog:[.024,.025,.108,.54],deer:[.033,.040,.041,.30],
      elephant:[.014,.018,.066,-.60],zebra:[.017,.018,.109,-.30],tiger:[.022,.023,.141,.48],
      raccoon:[.041,.038,.105,.30],crocodile:[.036,.041,.145,-.48]})[form];
    if(tail){
      const [tx,ty,tz,tilt]=tail;
      const mesh=oval("animal-tail",form==="rabbit"?cream:fur,[0,-.43,.065+d+tz*.58],[tx,ty,tz]);
      mesh.rotation.x=tilt;
      if(form==="fox")oval("animal-tail-tip",cream,[0,-.38,.065+d+tz*1.32],[.031,.033,.048]).rotation.x=tilt;
    }
  }

  function humanArms(p,body,shirt,skin,shoulders){
    const up=new T.Vector3(0,1,0), shoulder=new T.Vector3(), wrist=new T.Vector3(), elbow=new T.Vector3();
    const direction=new T.Vector3(), bend=new T.Vector3(), segment=new T.Vector3();
    const arms=[-1,1].map(sign=>{
      const upper=p.mesh(body,new T.CylinderGeometry(.044,.058,1,8),shirt,[0,0,0]);
      const lower=p.mesh(body,new T.CylinderGeometry(.027,.043,1,8),skin,[0,0,0]);
      upper.name="avatar-upper-arm";lower.name="avatar-forearm";
      upper.visible=lower.visible=false;
      return {sign,upper,lower};
    });
    const fit=(mesh,a,b)=>{
      segment.subVectors(b,a);const length=segment.length();
      mesh.visible=length>.001;
      if(!mesh.visible)return;
      mesh.position.copy(a).lerp(b,.5);
      mesh.quaternion.setFromUnitVectors(up,segment.multiplyScalar(1/length));
      mesh.scale.y=length+.014;
    };
    return (left,right,pointing)=>{
      arms.forEach(({sign,upper,lower},i)=>{
        const grip=i===0?left:right;
        if(!body.visible||!grip.visible){upper.visible=lower.visible=false;return;}
        shoulder.set(sign*shoulders*.81,-.23,.064);
        // Grip space: +Z points back along the handle / palm; the wrist
        // is offset from the tracked grip, not attached to a button.
        wrist.set(0,pointing?0:-.020,pointing?.050:.056);
        body.worldToLocal(grip.localToWorld(wrist));
        direction.subVectors(wrist,shoulder);const length=direction.length();
        if(length<.025){upper.visible=lower.visible=false;return;}
        direction.multiplyScalar(1/length);
        bend.set(sign*.32,-1,.20);bend.addScaledVector(direction,-bend.dot(direction));
        if(bend.lengthSq()<.001)bend.set(sign,0,0).addScaledVector(direction,-sign*direction.x);
        elbow.copy(shoulder).lerp(wrist,.53).addScaledVector(bend.normalize(),Math.min(.23,Math.sqrt(Math.max(0,.29**2-(length*.5)**2))));
        fit(upper,shoulder,elbow);fit(lower,elbow,wrist);
      });
    };
  }

  function build(id, profile = {}) {
    const p = parts();
    const random = appearance(id);
    const feminine = feminineLook(profile, random.feminine);
    const color = profile.color || random.color, accessory = profile.style || random.accessory;
    const group = new T.Group(), head = new T.Group(), body = new T.Group();
    const shirt = p.material(color), skin = p.material("#e7b694"), dark = p.material("#22303b");
    // XR meldet die Augenhöhe. Gesicht und Schädel darum modellieren,
    // statt eine Kugel mit ihrem Mittelpunkt an der Augenpose zu zeigen.
    // Breite, Höhe, Tiefe, Schulterbreite, Rumpflänge, Augenabstand.
    const [faceWidth, faceHeight, depth, shoulders, torsoHeight, eyes] = ({
      slim: [0.074, 0.129, 0.076, 0.153, 0.265, 0.029],
      broad: [0.116, 0.119, 0.097, 0.259, 0.219, 0.045],
      round: [0.110, 0.108, 0.104, 0.218, 0.235, 0.040],
      tall: [0.092, 0.151, 0.086, 0.195, 0.302, 0.034],
      compact: [0.089, 0.100, 0.085, 0.174, 0.185, 0.034],
      oval: [0.079, 0.143, 0.095, 0.223, 0.212, 0.030]
    })[profile.form] || [0.094, 0.126, 0.091, 0.205, 0.255, 0.035];
    // Position der Gesichtsfront bleibt annähernd am Augenanker.
    const animal=Object.hasOwn(furColors,profile.form);
    const fur=animal?p.material(furColors[profile.form]):null;
    if(animal)animalHead(p,head,profile.form,fur,dark);
    else {
    p.oval(head, skin, [0, -0.023, depth - 0.056], [faceWidth, faceHeight, depth]);
    const jaw = profile.form === "broad" || profile.form === "compact";
    if (jaw) {
      p.oval(head, skin, [0, -0.079, 0.009], [faceWidth * 0.83, 0.055, 0.070]);
    }
    for (const sign of [-1, 1]) {
      p.oval(head, skin, [sign * faceWidth, -0.022, depth - 0.061], [0.016, 0.027, 0.018]);
      p.oval(head, dark, [sign * eyes, 0, -0.049], [0.011, 0.012, 0.008]);
    }
    p.oval(head, skin, [0, -0.029, -0.059], [0.018, 0.023, 0.021]);
    p.oval(head, dark, [0, jaw ? -0.073 : -0.067, jaw ? -0.063 : -0.053], [0.023, 0.006, 0.008]);
    if (feminine) {
      const hair = p.material("#493029");
      p.oval(head, hair, [0, 0.055, depth - 0.043], [faceWidth * 1.04, 0.059, depth * 0.93]);
      // Gesicht liegt bei −z; die breite hintere Haarpartie muss den Schädel
      // von der Krone bis zum Nacken auch zwischen den Seitensträhnen abdecken.
      const back = p.oval(head, hair, [0, -0.026, depth * 1.35 - 0.056],
        [faceWidth * 1.13, faceHeight * 1.12, depth * 0.85]);
      back.name = "hair-back";
      for (const side of [-1, 1]) {
        p.oval(head, hair, [side * faceWidth * 0.83, -0.040, depth - 0.021], [0.032, 0.115, 0.064]);
        p.oval(head, dark, [side * (eyes + 0.009), 0.008, -0.054], [0.013, 0.005, 0.005]);
      }
    }
    }
    if(animal)animalBody(p,body,profile.form,fur,dark);
    else {
      p.oval(body, shirt, [0, -0.155 - torsoHeight, 0.065], [shoulders, torsoHeight, shoulders * 0.53]);
      for (const sign of [-1, 1]) {
        const sleeve = p.oval(body, shirt, [sign * shoulders * 0.81, -0.245, 0.065], [0.075, 0.108, 0.087]);
        sleeve.rotation.z = sign * 0.27;
      }
      p.oval(body, skin, [0, -0.175, 0.04], [0.054, 0.075, 0.049]);
    }
    if (accessory === "hat") {
      p.mesh(head, new T.CylinderGeometry(0.128, 0.128, 0.013, 24), shirt, [0, 0.078, 0.035]);
      p.mesh(head, new T.CylinderGeometry(0.082, 0.088, 0.071, 24), shirt, [0, 0.115, 0.035]);
    } else if (accessory === "glasses") {
      for (const sign of [-1, 1]) p.mesh(head, new T.TorusGeometry(0.025, 0.004, 8, 20), dark, [sign * eyes, 0, -0.061]);
      p.mesh(head, new T.BoxGeometry(0.027, 0.006, 0.006), dark, [0, 0.005, -0.062]);
    } else if (accessory === "monocle") {
      const gold = p.material("#ddb756");
      p.mesh(head, new T.TorusGeometry(0.025, 0.004, 8, 20), gold, [eyes, 0, -0.061]);
      p.mesh(head, new T.CylinderGeometry(0.0015, 0.0015, 0.059, 8), gold, [0.059, -0.031, -0.058]);
    } else if (accessory === "cape") {
      const cape = p.oval(body, shirt, [0, -0.22 - torsoHeight * 0.9, 0.12 + shoulders * 0.35],
        [shoulders * 1.02, torsoHeight * 1.02, 0.038]);
      cape.rotation.x = -0.16;
      p.oval(body, shirt, [0, -0.23, 0.087], [0.15, 0.04, 0.105]);
    } else if (accessory === "mohawk") {
      for (let i = 0; i < 5; i++) p.mesh(head, new T.CylinderGeometry(0, 0.018, 0.067 - i * 0.007, 5), shirt,
        [0, 0.116 - i * 0.003, -0.016 + i * 0.023]);
    } else if (accessory === "crown") {
      const gold = p.material("#dda941");
      p.mesh(head, new T.CylinderGeometry(0.074, 0.081, 0.023, 24), gold, [0, 0.091, 0.035]);
      for (let i = 0; i < 5; i++) {
        const a = i * 2 * Math.PI / 5;
        p.mesh(head, new T.CylinderGeometry(0, 0.018, 0.043, 4), gold, [0.066 * Math.cos(a), 0.115, 0.035 + 0.066 * Math.sin(a)]);
      }
    } else if (accessory === "antenna") {
      p.mesh(head, new T.CylinderGeometry(0.004, 0.006, 0.090, 12), dark, [0, 0.128, 0.035]);
      p.oval(head, shirt, [0, 0.176, 0.035], [0.018, 0.018, 0.018]);
    } else if (accessory === "headband") {
      p.mesh(head, new T.CylinderGeometry(0.096, 0.096, 0.019, 32), shirt, [0, 0.041, 0.035], [1, 1, 0.97]);
    } else if (accessory === "hair") {
      for (let i = -1; i <= 1; i++) p.oval(head, dark, [i * 0.049, 0.082 - i * 0.007, 0.030], [0.042, 0.038, 0.067]);
    }
    const controllers = {}, hands = {};
    for (const side of ["left", "right"]) {
      controllers[side] = F.PicoModels.build(side);
      hands[side] = hand(side, animal ? furColors[profile.form] : "#e7b694");
    }
    const left = new T.Group(), right = new T.Group();
    left.add(controllers.left.group, hands.left.group);
    right.add(controllers.right.group, hands.right.group);
    group.add(head, body, left, right);
    const poseArms=animal?null:humanArms(p,body,shirt,skin,shoulders);
    let badge;
    if (profile.name) {
      const canvas = document.createElement("canvas");
      canvas.width = 512; canvas.height = 96;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#233139"; ctx.fillRect(0, 0, 512, 96);
      ctx.font = "bold 44px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffffff"; ctx.fillText(profile.name, 256, 48, 480);
      const texture = new T.CanvasTexture(canvas);
      badge = new T.Sprite(new T.SpriteMaterial({map: texture, depthWrite: false}));
      badge.position.set(0, 0.227, 0.035);
      badge.scale.set(0.42, 0.07875, 1);
      badge.raycast = function () {};
      body.add(badge);
    }
    return {group, head, body, left, right, setHands(enabled) {
      for (const side of ["left", "right"]) {
        controllers[side].group.visible = !enabled;
        hands[side].group.visible = enabled;
      }
    }, updateArms(pointing) {poseArms?.(left,right,pointing);}, dispose() {
      group.removeFromParent();
      if (badge) { badge.material.map.dispose(); badge.material.dispose(); }
      p.dispose();
      for (const side of ["left", "right"]) { controllers[side].dispose(); hands[side].dispose(); }
    }};
  }

  F.AvatarModels = {appearance, feminineLook, build, hand,
    showsHands() { return !!F.Settings?.showPointingHands && !F.Tutorial?.active; }};
})(window.FKCVR);