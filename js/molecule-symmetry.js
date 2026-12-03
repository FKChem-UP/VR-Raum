"use strict";

(function (F) {
  const T = AFRAME.THREE;
  const tau = Math.PI * 2;
  const dot = (a,b) => a.reduce((sum,v,i) => sum + v*b[i],0);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => {const l = Math.hypot(...a); return l > 1e-7 ? a.map(v=>v/l) : null;};
  const mean = points => points[0].map((_,i) => points.reduce((s,p)=>s+p[i],0)/points.length);
  const ring = (n,r,z=0) => Array.from({length:n},(_,i) => [r*Math.cos(tau*i/n),r*Math.sin(tau*i/n),z]);
  const make = (symbols, points, bonds) => ({atoms: points.map((p,i)=>({p,element:symbols[i]})), bonds});
  // Idealized geometries; relative coordinates, not measurement data.
  const waterAngle = 104.5 * Math.PI/360;
  const models = {
    water: make(["O","H","H"], [[0,0,0],[-Math.sin(waterAngle),Math.cos(waterAngle),0],[Math.sin(waterAngle),Math.cos(waterAngle),0]], [[0,1],[0,2]]),
    bf: make(["B","F","F","F"], [[0,0,0],...ring(3,1)], [[0,1],[0,2],[0,3]]),
    ammonia: make(["N","H","H","H"], [[0,0,0.38],...ring(3,0.94,-0.12)], [[0,1],[0,2],[0,3]]),
    xenon: make(["Xe","F","F","F","F"], [[0,0,0],...ring(4,1)], [[0,1],[0,2],[0,3],[0,4]]),
    benzene: make([...Array(6).fill("C"),...Array(6).fill("H")], [...ring(6,1),...ring(6,1.77)],
      Array.from({length:6},(_,i)=>[[i,(i+1)%6],[i,i+6]]).flat())
  };
  // [horizontal, vertical, viewing normal] are right-handed unit vectors.
  const views = [
    {name:"Draufsicht · entlang z", u:[1,0,0],v:[0,1,0],n:[0,0,1]},
    {name:"Seitenansicht · entlang y",u:[1,0,0],v:[0,0,-1],n:[0,1,0]},
    {name:"Endansicht · entlang x",u:[0,0,-1],v:[0,1,0],n:[1,0,0]}
  ];
  const project = (view,p) => [dot(p,view.u),dot(p,view.v)];
  const lift = (view,p) => view.u.map((v,i)=>v*p[0]+view.v[i]*p[1]);
  const mirror = (p,n) => ({type:"mirror",p,n});
  const inversion = p => ({type:"inversion",p});
  const rotation = (p,n,order) => ({type:"axis",p,n,order});
  const origin = [0,0,0];
  const lessons = {
    13: {title:"00 · Zeichenhilfe", model:"xenon", tasks:[
      {title:"Gelöst: Spiegelebene", hint:"Der Strich ist die Kantenspur: Die Ebene steht senkrecht zum Ansichtsbild. Teste die Spiegelung.", solution:mirror(origin,[1,0,0])},
      {title:"Gelöst: Inversionszentrum", hint:"Punkt i: Jedes Atom landet auf der Gegenseite im gleichen Abstand. Ein Zentrum muss kein Atom sein.", solution:inversion(origin)},
      {title:"Gelöst: Drehachse", hint:"Blick entlang der Achse: Bogen und Winkel zeigen die Drehung. Von der Seite sieht man die Achse als Linie.", solution:rotation(origin,[0,0,1],4)}]},
    3: {title:"01 · H₂O", model:"water", tasks:[
      {title:"Spiegeln und H tauschen", tool:"trace", hint:"Setze in der Draufsicht zwei Punkte für die Spiegelspur, die beide H vertauscht.", solution:mirror(origin,[1,0,0]), goal:"swap"},
      {title:"Spiegeln ohne Platzwechsel", tool:"plane", count:3, hint:"Wähle am Modell O und beide H. Welche Ebene lassen alle drei Atome fest?", solution:mirror(origin,[0,0,1]), goal:"fixed"}]},
    2: {title:"02 · BF₃", model:"bf", tasks:[
      {title:"Drei Spiegelspuren", tool:"trace", hint:"Finde nacheinander drei verschiedene Spuren in der Draufsicht. Teste jede Ebene einzeln.", solution:mirror(origin,[0,1,0]), total:3, goal:"swap"},
      {title:"Ist B ein Inversionszentrum?", tool:"center", count:1, hint:"Wähle B als Kandidaten. Prüfe, ob dabei wirklich alle drei F einen Platz treffen.", solution:inversion(origin), goal:"reject"}]},
    1: {title:"03 · NH₃", model:"ammonia", tasks:[
      {title:"Welche Drehung passt?", tool:"normal", order:3, hint:"Draufsicht: Markiere die Achse am Zentrum des H-Dreiecks. Vergleiche 90° und 120°.", solution:rotation(origin,[0,0,1],3), goal:"axis3"},
      {title:"Ist das H-Dreieck ein Spiegel?", tool:"plane", count:3, hint:"Wähle die drei H im Modell und teste die Ebene. Wohin wird das N abgebildet?", solution:mirror([0,0,-0.12],[0,0,1]), goal:"reject"}]},
    0: {title:"04 · XeF₄", model:"xenon", tasks:[
      {title:"Inversion am Zentralatom", tool:"center", count:1, hint:"Klicke Xe am Modell und teste die Inversion. Welches F liegt dem Ausgangs-F gegenüber?", solution:inversion(origin)},
      {title:"90° statt Inversion", tool:"normal", order:4, hint:"Setze die Achse in der Draufsicht. Nach 90° landet F auf einem anderen Platz als bei Inversion.", solution:rotation(origin,[0,0,1],4), goal:"axis4"}]},
    8: {title:"05 · Benzol", model:"benzene", tasks:[
      {title:"Ein Zentrum ohne Atom", tool:"center", count:6, element:"C", hint:"Markiere die sechs C-Atome. Ihr geometrischer Mittelpunkt ist ein Kandidat: Prüfe ihn auch mit allen H.", solution:inversion(origin)},
      {title:"Eine C₂-Achse in der Ringebene", tool:"line", order:2, hint:"Setze in der Draufsicht zwei Punkte durch gegenüberliegende Ringplätze. In der Endansicht erscheint der Halbkreis.", solution:rotation(origin,[1,0,0],2), goal:"axis2"}]}
  };

  function transform(p, op, f=1) {
    const r = sub(p,op.p);
    if (op.type === "inversion") return op.p.map((v,i)=>v+(1-2*f)*r[i]);
    if (op.type === "mirror") return p.map((v,i)=>v-2*f*dot(r,op.n)*op.n[i]);
    const theta = tau*f/op.order, c = Math.cos(theta), s = Math.sin(theta), turn = cross(op.n,r);
    return op.p.map((v,i)=>v+c*r[i]+s*turn[i]+(1-c)*dot(r,op.n)*op.n[i]);
  }
  function evaluate(atoms,op,tolerance=0.105) {
    const candidates = atoms.map(atom => {
      const p = transform(atom.p,op);
      return atoms.flatMap((target,j)=>{
        const distance = Math.hypot(...sub(target.p,p));
        return atom.element === target.element && distance <= tolerance ? [{j,distance}] : [];
      }).sort((a,b)=>a.distance-b.distance);
    });
    const owner = new Map();
    function assign(i,seen) {
      for (const {j} of candidates[i]) {
        if (seen.has(j)) continue;
        seen.add(j);
        if (!owner.has(j) || assign(owner.get(j),seen)) {owner.set(j,i);return true;}
      }
      return false;
    }
    atoms.forEach((_,i)=>assign(i,new Set()));
    const mapping = atoms.map(()=>-1);
    owner.forEach((i,j)=>{mapping[i]=j;});
    return {valid:!mapping.includes(-1),mapping};
  }
  function fromProjection(tool,view,a,b,order) {
    const p = lift(view,a);
    if (tool === "normal") return rotation(p,view.n,order);
    if (!b || Math.hypot(...sub(b,a)) < 0.15) return null;
    const direction = unit(sub(lift(view,b),p));
    return tool === "trace" ? mirror(p,cross(direction,view.n)) : rotation(p,direction,order);
  }
  function fromAtoms(tool,points) {
    if (!points.length) return null;
    if (tool === "center") return inversion(mean(points));
    if (tool !== "plane" || points.length !== 3) return null;
    const n = unit(cross(sub(points[1],points[0]),sub(points[2],points[0])));
    return n ? mirror(points[0],n) : null;
  }
  const ink = "#f0f8ff", accent = "#ffdf85", dim = "#a8cadc";
  const colors = {O:"#ff8589",H:"#fcfcff",B:"#eeb77d",F:"#83dba7",N:"#829fff",Xe:"#ce9fff",C:"#9ab2c6"};
  const panels = [[28,130],[435,130],[842,130]];
  const panelSize = [380,292];
  const route = [13,3,2,1,0,8];

  AFRAME.registerComponent("fkc-molecule-symmetry", {
    schema:{station:{type:"int",default:13}, width:{default:4.8},height:{default:2.7}},
    init() {
      this.lesson=lessons[this.data.station]; this.model=models[this.lesson.model];
      this.resources=new Set(); this.step=0;
      const room=this.el.parentEl.parentEl;
      this.modelEl=room.querySelector(`[data-symmetry-model='${this.data.station}']`);
      this.modelEl.fkcSymmetry=this;
      this.el.fkcSymmetry=this;
      this.group=new T.Group(); this.modelEl.setObject3D("symmetry",this.group);
      this.group.scale.setScalar(this.lesson.model === "benzene" ? 0.35 : 0.48);
      this.canvas=document.createElement("canvas"); this.canvas.width=1280; this.canvas.height=720;
      this.ctx=this.canvas.getContext("2d");
      this.texture=this.keep(new T.CanvasTexture(this.canvas)); this.texture.encoding=T.sRGBEncoding;
      this.texture.generateMipmaps=false; this.texture.minFilter=T.LinearFilter;
      this.board=new T.Mesh(this.keep(new T.PlaneGeometry(this.data.width,this.data.height)),
        this.keep(new T.MeshBasicMaterial({map:this.texture,toneMapped:false})));
      this.el.setObject3D("mesh", this.board);
      const sphere=this.keep(new T.SphereGeometry(1,18,12));
      const material=(color,options={})=>this.keep(new T.MeshBasicMaterial({color,...options,toneMapped:false}));
      const add=(geo,mat)=>{const mesh=new T.Mesh(geo,mat);this.group.add(mesh);return mesh;};
      this.atomMeshes=this.model.atoms.map(({p,element},i)=>{
        const mesh=add(sphere,material(colors[element]));mesh.position.fromArray(p);
        mesh.scale.setScalar(element==="H" ? 0.105 : 0.17);mesh.userData.symmetryAtom=i;return mesh;
      });
      this.ghosts=this.atomMeshes.map(atom=>{
        const mesh=add(sphere,material(accent,{wireframe:true,depthTest:false,depthWrite:false}));
        mesh.scale.copy(atom.scale).multiplyScalar(1.22);mesh.renderOrder=4;mesh.raycast=()=>{};return mesh;
      });
      const rod=this.keep(new T.CylinderGeometry(0.034,0.034,1,8)), rodMat=material("#cad7df"), up=new T.Vector3(0,1,0);
      this.model.bonds.forEach(([a,b])=>{
        const start=this.atomMeshes[a].position,end=this.atomMeshes[b].position, dir=end.clone().sub(start);
        const mesh=add(rod,rodMat);mesh.scale.y=dir.length();mesh.position.copy(start).lerp(end,0.5);
        mesh.quaternion.setFromUnitVectors(up,dir.normalize());mesh.raycast=()=>{};
      });
      this.marker=add(sphere,material(accent,{depthTest:false,depthWrite:false}));this.marker.scale.setScalar(0.092);this.marker.renderOrder=3;
      this.plane=add(this.keep(new T.PlaneGeometry(3.5,3.5)),material("#62e0ff",{side:T.DoubleSide,transparent:true,opacity:0.27,depthWrite:false}));
      this.axis=add(rod,material(accent));this.axis.scale.set(0.52,3.5,0.52);
      [this.marker,this.plane,this.axis].forEach(m=>{m.raycast=()=>{};});
      this.arcGeometry=this.keep(new T.BufferGeometry());
      this.arcGeometry.setAttribute("position",new T.BufferAttribute(new Float32Array(35*3),3));
      this.arc=new T.Line(this.arcGeometry,this.keep(new T.LineBasicMaterial({color:accent})));this.arc.frustumCulled=false;this.arc.raycast=()=>{};this.group.add(this.arc);
      this.prepare(); F.invalidateHits?.();
    },
    keep(x){this.resources.add(x);return x;},
    prepare() {
      this.task=this.lesson.tasks[this.step];this.order=this.task.order || this.task.solution.order || 2;
      this.op=this.task.tool ? null : this.task.solution;this.picks=[];this.anchor=null;this.done=[];this.result=null;this.elapsed=null;
      this.message=this.task.tool ? "Konstruiere einen Kandidaten und teste ihn." : "Gelöstes Beispiel: Teste die eingezeichnete Operation.";
      this.update();
    },
    update() {
      const op=this.op;
      this.marker.visible=op?.type==="inversion";this.plane.visible=op?.type==="mirror";this.axis.visible=this.arc.visible=op?.type==="axis";
      if(op){
        const point=new T.Vector3(...op.p);
        const mesh=op.type==="mirror"?this.plane:op.type==="axis"?this.axis:this.marker;mesh.position.copy(point);
        if(op.n){const n=new T.Vector3(...op.n);mesh.quaternion.setFromUnitVectors(new T.Vector3(0,op.type==="axis"?1:0,op.type==="mirror"?1:0),n);}
        if(op.type==="axis"){
          const u=unit(cross(op.n,Math.abs(op.n[0])<0.8?[1,0,0]:[0,1,0]));
          const a=op.p.map((v,i)=>v+op.n[i]*0.82), start=a.map((v,i)=>v+u[i]*0.57);
          const attr=this.arcGeometry.attributes.position;
          for(let i=0;i<35;i++)attr.setXYZ(i,...transform(start,op,i/34));
          attr.needsUpdate=true;
        }
      }
      this.ghosts.forEach(g=>{g.visible=false;});
      this.atomMeshes.forEach((mesh,i)=>mesh.material.color.set(this.picks.includes(i)?accent:colors[this.model.atoms[i].element]));
      this.draw();
    },
    pixel(view,p) {
      const [x,y]=panels[view], [u,v]=project(views[view],p);
      const scale=this.lesson.model==="benzene"?62:106;
      return [x+190+scale*u,y+160-scale*v];
    },
    draw() {
      const c=this.ctx, task=this.task, op=this.op, title=this.lesson.title;
      const text=(s,x,y,size=29,color=ink,max=1220)=>{c.fillStyle=color;c.font=`${size}px Arial`;c.fillText(s,x,y,max);};
      c.fillStyle="#102738";c.fillRect(0,0,1280,720);
      text(`${title}  ·  ${task.title}`,28,59,44,accent);
      text(`${this.step+1}/${this.lesson.tasks.length} · Modellgeometrie · keine Elementarzelle`,29,103,25,dim);
      const line=(a,b,color,width=3)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();};
      const disc=(p,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(...p,r,0,tau);c.fill();};
      views.forEach((view,j)=>{
        const [x,y]=panels[j], [w,h]=panelSize;
        c.fillStyle="#193c50";c.fillRect(x,y,w,h);text(view.name,x+15,y+35,23,ink,w-30);
        c.save();c.beginPath();c.rect(x+4,y+45,w-8,h-48);c.clip();
        const px=p=>this.pixel(j,p);
        if(op){
          if(op.type==="mirror"){
            const direction=unit(cross(op.n,view.n));
            if(direction && Math.abs(dot(op.n,view.n))<1e-6){
              const p=op.p.map((v,i)=>v-dot(op.p,view.n)*view.n[i]);
              const u=dot(op.n,view.u),v=dot(op.n,view.v), factor=(dot(op.n,op.p)-dot(op.n,p))/(u*u+v*v);
              const q=p.map((v,i)=>v+factor*(u*view.u[i]+dot(op.n,view.v)*view.v[i]));
              line(px(q.map((v,i)=>v-5*direction[i])),px(q.map((v,i)=>v+5*direction[i])),"#62e0ff",4);
            }else if(!direction){c.fillStyle="rgba(98,224,255,0.18)";c.fillRect(x+4,y+45,w-8,h-48);text("σ · flächig",x+12,y+h-11,21,"#62e0ff");}
            else text("σ schräg · siehe 3D-Modell",x+12,y+h-11,21,"#62e0ff");
          }else if(op.type==="axis"){
            const p=px(op.p);
            if(Math.abs(dot(op.n,view.n))>0.98){
              const sense=-Math.sign(dot(op.n,view.n)), end=-Math.PI/2+sense*tau/op.order;
              c.strokeStyle=accent;c.lineWidth=4;c.beginPath();c.arc(...p,55,-Math.PI/2,end,sense<0);c.stroke();
              const tip=[p[0]+55*Math.cos(end),p[1]+55*Math.sin(end)],dir=[-sense*Math.sin(end),sense*Math.cos(end)];
              for(const sign of [-1,1])line(tip,[tip[0]-13*dir[0]+sign*7*dir[1],tip[1]-13*dir[1]-sign*7*dir[0]],accent,4);
              text(`${360/op.order}°`,p[0]+60,p[1]-7,21,accent);
            }else line(px(op.p.map((v,i)=>v-4*op.n[i])),px(op.p.map((v,i)=>v+4*op.n[i])),accent,4);
          }
        }
        this.model.bonds.forEach(([a,b])=>line(px(this.model.atoms[a].p),px(this.model.atoms[b].p),"#98adb9",5));
        // Draw the nearest atom last at projection overlaps.
        this.model.atoms.map((a,i)=>({a,i})).sort((a,b)=>dot(a.a.p,view.n)-dot(b.a.p,view.n)).forEach(({a,i})=>{
          const p=px(a.p);disc(p, a.element==="H"?10:15,this.picks.includes(i)?accent:colors[a.element]);
          text(a.element,p[0]+13,p[1]-10,22,ink);
        });
        if(op?.type==="inversion"){
          const a=px(op.p);c.strokeStyle=accent;c.lineWidth=3;c.beginPath();c.arc(...a,19,0,tau);c.stroke();
          text("i",a[0]+20,a[1]+14,24,accent);
        }
        if(this.anchor?.view===j)disc(this.anchor.pixel,5,accent);
        c.restore();
      });
      const wrap=(s,y)=>{
        let row="";c.font="28px Arial";
        for(const word of s.split(" ")){const next=row?`${row} ${word}`:word;
          if(c.measureText(next).width>1208){text(row,28,y,28);y+=32;row=word;}else row=next;}
        text(row,28,y,28);
      };
      wrap(task.hint,466);
      text(this.message,28,551,28,this.result?.valid===false?"#ffadab":accent);
      const picks=task.count ? `Auswahl: ${this.picks.length}/${task.count} Atome · ` : "";
      const next=lessons[route[route.indexOf(this.data.station)+1]];
      text(`${picks}${next?`Nächste Station: ${next.title}`:"Ende des Molekülparcours"}`,28,590,24,dim);
      const actions=[["test","Operation testen"],["reset","Kandidat löschen"],["hint","Lösung zeigen"]];
      if(op?.type==="axis"||task.order)actions.push(["angle",`C${this.order} · ${360/this.order}° wechseln`]);
      if(this.lesson.tasks.length>1){actions.push(["back","‹ Aufgabe"],["next","Aufgabe ›"]);}
      this.buttons=actions.map(([id,label],i)=>{
        const w=1216/actions.length,x=28+i*w;
        c.fillStyle="#29566e";c.fillRect(x,620,w-9,73);text(label,x+13,665,24,ink,w-33);return {id,x,w:w-9};
      });
      this.texture.needsUpdate=true;
    },
    setCandidate(op) {this.op=op;this.result=null;this.elapsed=null;this.update();},
    atom(index) {
      const task=this.task, atom=this.model.atoms[index];
      if(!atom||!task.count)return;
      if(task.element && atom.element!==task.element){this.message=`Hier werden nur ${task.element}-Atome ausgewählt.`;this.draw();return;}
      if(this.picks.includes(index))this.picks=this.picks.filter(i=>i!==index);
      else if(this.picks.length===task.count)this.picks=[index];
      else this.picks.push(index);
      const points=this.picks.map(i=>this.model.atoms[i].p);
      this.message=points.length===task.count?"Kandidat konstruiert. Prüfe die Abbildung aller Atome.":`${points.length} von ${task.count} Atomen gewählt.`;
      this.setCandidate(points.length===task.count?fromAtoms(task.tool,points):null);
    },
    boardClick(uv) {
      if(!uv)return;
      const x=uv.x*1280,y=(1-uv.y)*720;
      const button=y>=620&&y<=693&&this.buttons.find(b=>x>=b.x&&x<=b.x+b.w);
      if(button){this.action(button.id);return;}
      const j=panels.findIndex(([px,py])=>x>=px+4&&x<=px+376&&y>=py+45&&y<=py+289);
      if(j<0||!this.task.tool)return;
      if(this.task.count){
        const nearby=this.model.atoms.map((a,i)=>({i,d:Math.hypot(...sub(this.pixel(j,a.p),[x,y]))})).filter(v=>v.d<19);
        if(nearby.length>1){this.message="Hier überdecken sich Atome. Nutze eine andere Ansicht oder das 3D-Modell.";this.draw();}
        else if(nearby.length)this.atom(nearby[0].i);
        return;
      }
      const [px,py]=panels[j],scale=this.lesson.model==="benzene"?62:106;
      const point=[(x-px-190)/scale,(py+160-y)/scale],tool=this.task.tool;
      if(tool==="normal"){
        this.message="Achse senkrecht zu dieser Ansicht gesetzt.";
        this.setCandidate(fromProjection(tool,views[j],point,null,this.order));
      }else if(this.anchor?.view===j){
        const op=fromProjection(tool,views[j],this.anchor.point,point,this.order);
        this.anchor=null;this.message=op?"Kandidat eingezeichnet. Teste die Operation.":"Punkte zu nah beieinander. Setze sie weiter auseinander.";
        this.setCandidate(op);
      }else{this.anchor={view:j,point,pixel:[x,y]};this.message="Setze den zweiten Punkt in derselben Ansicht.";this.draw();}
    },
    action(id) {
      if(id==="test"){
        if(!this.op){this.message="Zeichne zuerst einen Kandidaten ein.";this.draw();return;}
        const result=this.result=evaluate(this.model.atoms,this.op), goal=this.task.goal;
        this.elapsed=0;
        if(result.valid){
          const fixed=result.mapping.filter((j,i)=>j===i).length;
          const correct= goal==="swap"?fixed<this.model.atoms.length:goal==="fixed"?fixed===this.model.atoms.length:
            goal?.startsWith("axis")?this.op.order===Number(goal.slice(4)):goal!=="reject";
          const key=result.mapping.join(",");
          if(correct&&!this.done.includes(key))this.done.push(key);
          this.message=`Deckung: ${fixed} ortsfest, ${result.mapping.length-fixed} vertauscht. `+
            (this.task.total?`${this.done.length}/${this.task.total} verschiedene Spiegel bestätigt.`:correct?"Ziel erreicht.":"Vergleiche noch mit dem Arbeitsauftrag.");
        }else{
          const missing=result.mapping.flatMap((v,i)=>v<0?[i]:[]);
          this.message=`Keine Deckung: ${missing.length} ohne passenden Platz (z. B. ${this.model.atoms[missing[0]].element}).`;
          if(goal==="reject")this.message+=" Kandidat widerlegt.";
        }
        this.draw();
      }else if(id==="reset"){
        this.picks=[];this.anchor=null;this.done=[];this.message="Kandidat und Fortschritt dieser Aufgabe gelöscht.";this.setCandidate(this.task.tool?null:this.task.solution);
      }else if(id==="hint"){
        this.picks=[];this.anchor=null;this.order=this.task.solution.order||this.order;
        this.message=this.task.goal==="reject"?"Beispielkandidat zum Widerlegen eingeblendet.":"Ein Lösungskandidat ist eingeblendet. Teste ihn.";
        this.setCandidate(this.task.solution);
      }else if(id==="angle"){
        const orders=[2,3,4,6];this.order=orders[(orders.indexOf(this.order)+1)%orders.length];
        this.message=`Drehung um ${360/this.order}°. Die Achse bleibt gleich.`;
        this.setCandidate(this.op?.type==="axis"?{...this.op,order:this.order}:null);
      }else{
        this.step=(this.step+(id==="next"?1:-1)+this.lesson.tasks.length)%this.lesson.tasks.length;this.prepare();
      }
    },
    tick(_time,delta) {
      if(this.elapsed===null)return;
      this.elapsed+=Math.min(50,delta||0)/1000;
      const f=Math.min(1,this.elapsed/1.45);
      this.ghosts.forEach((mesh,i)=>{
        mesh.visible=true;mesh.position.fromArray(transform(this.model.atoms[i].p,this.op,f));
        mesh.material.color.set(f<1?accent:this.result.mapping[i]<0?"#ff576a":"#80ffaf");
      });
      if(f===1)this.elapsed=null;
    },
    remove() {
      this.modelEl?.removeObject3D("symmetry");this.el.removeObject3D("mesh");
      if(this.modelEl)delete this.modelEl.fkcSymmetry;
      delete this.el.fkcSymmetry;this.resources.forEach(r=>r.dispose()); F.invalidateHits?.();
    }
  });

  F.MoleculeSymmetry={lessons,models,views,transform,evaluate,fromProjection,fromAtoms,
    mount(frame,parent,index,placement,config) {
      const lesson=lessons[index];if(config.id!=="vorlesung-4"||!lesson)return false;
      const model=F.create("a-entity",{class:"vr-action",position:placement.model,rotation:placement.rotation},parent);
      model.dataset.symmetryModel=String(index);
      const board=F.create("a-entity",{class:"vr-action",position:"0 0 0.041"},frame);
      board.setAttribute("fkc-molecule-symmetry",{station:index,width:config.posterWidth,height:config.posterHeight});
      return true;
    },
    activate(hit,now) {
      const state=hit.el?.fkcSymmetry;if(!state)return false;
      if(F.Menu?.opened||F.HandMenu?.opened)return true;
      if(Number.isFinite(now)){
        if(now-(state.lastTrigger??-Infinity)<240)return true;
        state.lastTrigger=now;
      }
      const i=hit.mesh?.userData?.symmetryAtom;
      if(Number.isInteger(i))state.atom(i);else if(hit.mesh===state.board)state.boardClick(hit.uv);
      return true;
    }};
})(window.FKCVR);