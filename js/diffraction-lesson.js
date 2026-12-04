"use strict";

(function(F){
  const tau=2*Math.PI, rad=Math.PI/180, lambda=0.7107, cell=[5,6,7];
  const families=[[1,1,0],[1,0,0],[0,1,0],[2,0,0],[0,0,1],[1,0,1]];
  const motif=[{id:"N",p:[0,0,0],w:7,c:"#81b9ff"},{id:"O",p:[-.98,.60,0],w:8,c:"#ff9292"},{id:"Cl",p:[1.97,0,0],w:17,c:"#abeb85"}];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), norm=a=>Math.hypot(...a), mul=(a,s)=>a.map(v=>v*s);
  const add=(a,b)=>a.map((v,i)=>v+b[i]), unit=a=>mul(a,1/norm(a));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const vector=(hkl,a=cell)=>hkl.map((h,i)=>h/a[i]);
  const angle=(hkl,a=cell)=>2*Math.asin(lambda*norm(vector(hkl,a))/2)/rad;
  const amplitude=terms=>terms.reduce(([x,y],{weight,phase})=>[x+weight*Math.cos(phase),y+weight*Math.sin(phase)],[0,0]);
  const intensity=terms=>terms.length?(norm(amplitude(terms))/terms.reduce((s,t)=>s+t.weight,0))**2:0;
  const fmt=(v,n=2)=>v.toFixed(n).replace(".",",");
  const name=h=>`(${h.join(" ")})`;
  const title=["Einen Reflex verfolgen","Was streut ein Atom?","Zwei Wellen addieren","Warum wird ein Reflex schmal?","Netzebenen im 2D-Gitter","Bragg selbst finden","Nur den Kristall drehen","Detektorabstand verändern","Von 2D nach 3D","Die reziproke Karte","Reflex indizieren","Große Zelle, dichteres Muster","Zellmaße aus Reflexen","Vom Gitterpunkt zu NOCl","Position oder Intensität?"];
  const hints=[
    "Tippe den Fleck am Detektor an. Die Verbindung zur Probe zeigt eine Streurichtung, kein Bild eines Atoms. Merke dir diesen Referenzreflex.",
    "Schwenke den Beobachter. Auch ein einzelnes Streuzentrum liefert Beiträge in viele Richtungen. Die Kugel steht für Elektronendichte; die Amplitude ist hier vereinfacht.",
    "Vergleiche ganze und halbe Wellenlänge Gangunterschied. Zwei gleich starke Beiträge können sich verstärken oder auslöschen.",
    "Erhöhe die Wiederholungszahl je Richtung. Das berechnete Winkelprofil wird schmaler; die Höhe ist auf die jeweils maximal mögliche Summe normiert.",
    "Wechsle die Schar. Prüfe den senkrechten Abstand d. Die Gitterpunkte bleiben stehen: Die Ebenen sind geometrische Hilfen, keine Spiegel.",
    "Verändere 2θ in der symmetrischen Geometrie. Suche Δ = λ. Erst bei passendem Gangunterschied addieren sich die Beiträge benachbarter Ebenen gleichphasig.",
    "Detektor und Primärstrahl bleiben fest. Verdrehe nur die Probe und stelle sie zurück. Die Atome streuen weiter, aber der ausgewählte Reflex verliert an Stärke.",
    "Verschiebe den flachen Schirm. Der Abstand des Flecks von der Strahlmitte ändert sich; die Richtung und 2θ bleiben unverändert.",
    "Blende zwei weitere Lagen ein und geh um das Modell herum. Beim Wechsel zu (001) oder (101) bleibt die Zelle an ihren Achsen a, b, c ausgerichtet. Nur die Orientierung der markierten Ebenen ändert sich.",
    "Vergleiche die Scharen. Der reziproke Vektor steht senkrecht zur Schar und hat Länge 1/d. Verdopple a: In a* rücken die Punkte zusammen.",
    "Die Zellbasis ist bekannt. Setze Schritte in a*, b* und c*, bis der blaue Kandidat auf dem gelben Streuvektor liegt. Falsche Schritte kannst du zurücknehmen.",
    "Vergleiche dieselbe volle Kristalldrehung um b mit gleich großem Detektor und gleicher Wellenlänge. Dichtere reziproke Punkte bedeuten mehr mögliche Reflexereignisse im Messfenster, nicht zwangsläufig mehr Flecken in jeder Einzelaufnahme.",
    "Nutze λ und 2θ eines indizierten axialen Reflexes. Wähle mit 2d sin θ = λ die Zellkante in Å. Prüfe mit (200) und sage (110) voraus; die Lösung bleibt bis zum Vergleich verborgen.",
    "Statt Hilfspunkten stehen jetzt NOCl-Moleküle in 27 Zellen. Wähle N, O oder Cl. Das Phasenrad zeigt alle gleichartigen Atome; drei Beispielwege bleiben sichtbar. Verdrehe nur den Kristall.",
    "Vergleiche (110) und (010) jeweils bei Bragg. Verschiebe Cl in jeder Zelle gleich: Die Position bleibt, die Stärke kann sich ändern. I ∝ |F|²; die Phase misst der Detektor nicht. Keine Dichte-Rekonstruktion in diesem Lernweg."
  ];
  function initial(step=0){return {step,selected:false,repeat:2,family:[5,13].includes(step)?1:0,ratio:step===5?.85:1,tilt:0,detector:60,
    depth:false,scale:0,indices:[0,0,0],basis:0,scan:false,probe:0,answer:4,solved:[false,false,false],check200:false,prediction:false,guess:0,
    element:0,move:false,running:true,time:0};}
  const family=s=>families[s.family];
  const lengths=s=>s.scale===1?[10,6,7]:s.scale===2?[10,12,14]:cell;
  function sample(s){
    const a=lengths(s), h=family(s), g=vector(h,a), n=unit(g), c=Math.cos(s.tilt*rad), sn=Math.sin(s.tilt*rad);
    const transverse=unit(cross(n,Math.abs(n[2])>.9?[0,1,0]:[0,0,1]));
    const normal=add(mul(n,c),mul(transverse,sn));
    const q=mul(normal,norm(g)*s.ratio), theta=Math.asin(lambda*norm(q)/2);
    const N=s.step===1?1:s.step===2?2:s.step===3?s.repeat:3;
    const depth=s.step>=9||s.step===8&&s.depth?3:1;
    const centers=[];
    if(s.step===1)centers.push([0,0,0]);
    else if(s.step===2){centers.push([0,0,0],mul(n,1/norm(g)));}
    else for(let i=0;i<N;i++)for(let j=0;j<N;j++)for(let k=0;k<depth;k++)centers.push([(i-(N-1)/2)*a[0],(j-(N-1)/2)*a[1],(k-(depth-1)/2)*a[2]]);
    const basis=s.step>=13?motif:[{id:"•",p:[0,0,0],w:1,c:"#c4d8e5"}];
    const terms=centers.flatMap((center,index)=>basis.map(atom=>{
      const p=add(center,add(atom.p,[s.move&&atom.id==="Cl"?.45:0,0,0]));
      return {p,index,id:atom.id,color:atom.c,weight:atom.w,phase:tau*dot(q,p)};
    }));
    return {terms,centers,g,n,q,theta,transverse,d:1/norm(g),I:intensity(terms)};
  }
  // Elastic intersections for a full rotation about b. The detector is a fixed
  // plane normal to the incident beam; both crossing events are kept.
  const scans=new Map();
  function scan(mode){
    if(scans.has(mode))return scans.get(mode);
    const a=lengths({scale:mode}), k0=1/lambda, points=[];
    for(let h=-12;h<=12;h++)for(let k=-12;k<=12;k++)for(let l=-12;l<=12;l++){
      const g=vector([h,k,l],a), horizontal=Math.hypot(g[0],g[2]);
      const z=-(dot(g,g))/(2*k0), out=k0+z;
      if(!horizontal||Math.abs(z)>horizontal||out<=0)continue;
      const y=60*g[1]/out, x=60*Math.sqrt(Math.max(0,horizontal**2-z*z))/out;
      if(Math.abs(y)>22||x>28)continue;
      points.push([x,y]);if(x>1e-9)points.push([-x,y]);
    }
    scans.set(mode,points);return points;
  }
  function actions(s){
    switch(s.step){
    case 0:return [["spot","Reflex auswählen"]];
    case 1:return [["ratio","Fühler schwenken"]];
    case 2:return [["full","Δ = λ"],["half","Δ = λ / 2"]];
    case 3:return [["repeat",`${s.repeat} × ${s.repeat} Zentren`],["ratio","Fühler schwenken"]];
    case 4:return [["family",`${name(family(s))} wechseln`],["select","Abstand messen"]];
    case 5:return [["minus","2θ −"],["plus","2θ +"],["full","Δ = λ einstellen"]];
    case 6:return [["turn","Probe verdrehen"],["align","Zurück in Bragg-Lage"]];
    case 7:return [["distance",`${s.detector} mm wechseln`]];
    case 8:return [["depth",s.depth?"2D-Lage zeigen":"3D-Lagen einblenden"],["family",`${name(family(s))} wechseln`]];
    case 9:return [["family",`${name(family(s))} wechseln`],["scale","a verdoppeln / zurück"]];
    case 10:return [["basis",`Basis: ${["a*","b*","c*"][s.basis]}`],["add","+ 1"],["sub","− 1"],["select","hkl prüfen"]];
    case 11:return [["scale",["Zelle 5/6/7 Å","Nur a doppelt","a, b, c doppelt"][s.scale]],["scan","Gleichen Scan auswerten"]];
    case 12:return s.solved.every(Boolean)&&s.check200 ? [["guess",`(110): ${[8,10.6,13][s.guess]}° wählen`],["predict","Vorhersage prüfen"]] :
      [["probe","Reflex wechseln"],["answer",`${s.answer} Å ändern`],["select","Antwort prüfen"]];
    case 13:return [["element",`Atome: ${motif[s.element].id} wechseln`],["turn","Probe verdrehen"],["align","Bragg-Lage"]];
    default:return [["family",`${name(family(s))} wechseln`],["move",s.move?"Cl zurücksetzen":"Cl verschieben"]];
    }
  }
  function command(s,id){
    if(id==="spot"||id==="select")s.selected=true;
    if(id==="ratio")s.ratio=s.ratio>=1.2?.8:s.ratio+.1;
    if(id==="full"||id==="half")s.ratio=id==="full"?1:.5;
    if(id==="minus"||id==="plus")s.ratio=Math.max(.4,Math.min(1.6,Math.round(100*(s.ratio+(id==="plus"?.05:-.05)))/100));
    if(id==="repeat")s.repeat={2:4,4:8,8:2}[s.repeat];
    if(id==="distance")s.detector=s.detector===60?100:60;
    if(id==="turn")s.tilt=s.tilt>=12?4:s.tilt+4;
    if(id==="align")s.tilt=0;
    if(id==="depth")s.depth=!s.depth;
    if(id==="family"){
      const sequence=s.step===4?[0,1,2]:s.step===8?[1,4,5]:s.step===9?[0,1,3]:[0,2];
      s.family=sequence[(sequence.indexOf(s.family)+1)%sequence.length];s.selected=false;
    }
    if(id==="scale"){s.scale=(s.scale+1)%(s.step===11?3:2);s.scan=false;}
    if(id==="scan")s.scan=true;
    if(id==="basis")s.basis=(s.basis+1)%3;
    if(id==="add"||id==="sub"){s.indices[s.basis]=Math.max(-2,Math.min(3,s.indices[s.basis]+(id==="add"?1:-1)));s.selected=false;}
    if(id==="probe"){s.probe=(s.probe+1)%4;s.selected=false;}
    if(id==="answer"){s.answer=s.answer===9?3:s.answer+1;s.selected=false;}
    if(id==="select"&&s.step===12&&s.answer===cell[s.probe===3?0:s.probe]){
      if(s.probe===3)s.check200=true;else s.solved[s.probe]=true;
    }
    if(id==="predict")s.prediction=s.solved.every(Boolean)&&s.check200;
    if(id==="guess"){s.guess=(s.guess+1)%3;s.prediction=false;}
    if(id==="element")s.element=(s.element+1)%3;
    if(id==="move")s.move=!s.move;
    if(id==="play")s.running=!s.running;
  }

  const blue="#a9dcec", gold="#ffdf83", white="#eef6ff";
  function wavePoint(p,ray,u,time,scale,amplitude){
    const k=u<0?[1,0,0]:ray;
    const offset=amplitude*Math.min(1,Math.abs(u)*23)*Math.sin(tau*(time*.65-(p[0]+u)/(lambda*scale)));
    return [p[0]+u*k[0]-offset*k[1],p[1]+u*k[1]+offset*k[0],p[2]];
  }
  // Fixed oblique view of the crystallographic basis, independent of (hkl).
  function crystalView([x,y,z]){
    const u=Math.cos(.495)*x+Math.sin(.495)*z, v=-Math.sin(.495)*x+Math.cos(.495)*z;
    return [u,Math.cos(.317)*y-Math.sin(.317)*v,Math.sin(.317)*y+Math.cos(.317)*v];
  }
  function mount(demo){
    const T=AFRAME.THREE, group=new T.Group();demo.visual.add(group);
    const model=new T.Group();model.position.set(-1.18,1.71,-3.45);group.add(model);
    const board=demo.panel(group,[0,0.68,-3.44],5.18,0.88,1400,238);
    const heading=demo.panel(group,[0,2.94,-3.43],5.18,0.27,1400,74);
    const monitor=demo.panel(group,[1.65,1.99,-3.45],2.01,1.50,920,600);
    const sphere=demo.keep(new T.SphereGeometry(1,12,8));
    const materials=new Map();
    function mat(color){if(!materials.has(color))materials.set(color,demo.keep(new T.MeshBasicMaterial({color,toneMapped:false})));return materials.get(color);}
    function dotMesh(r,c){const m=new T.Mesh(sphere,mat(c));m.scale.setScalar(r);model.add(m);return m;}
    const sites=Array.from({length:81},()=>dotMesh(.024,blue));
    sites.forEach((mesh,i)=>{mesh.userData.lessonAtom=i;});
    const spot=dotMesh(.053,gold);spot.userData.lessonSpot=true;
    const face=new T.Mesh(demo.keep(new T.PlaneGeometry(.66,1.16)),demo.keep(new T.MeshBasicMaterial({color:"#6085a5",side:T.DoubleSide,transparent:true,opacity:.23,depthWrite:false})));
    model.add(face);
    const planes=Array.from({length:5},()=>{
      const mesh=new T.Mesh(demo.keep(new T.PlaneGeometry(1.32,1.10)),demo.keep(new T.MeshBasicMaterial({color:"#64d9f7",side:T.DoubleSide,transparent:true,opacity:.20,depthWrite:false})));model.add(mesh);return mesh;
    });
    function line(cap,color,segments=false){
      const geometry=demo.keep(new T.BufferGeometry()), attr=new T.BufferAttribute(new Float32Array(cap*3),3);
      geometry.setAttribute("position",attr);
      const L=segments?T.LineSegments:T.Line, mesh=new L(geometry,demo.keep(new T.LineBasicMaterial({color})));
      mesh.frustumCulled=false;mesh.raycast=()=>{};model.add(mesh);
      return points=>{points.forEach((p,i)=>attr.setXYZ(i,...p));attr.needsUpdate=true;geometry.setDrawRange(0,points.length);mesh.visible=points.length>0;};
    }
    function waveRibbon(color){
      const geometry=demo.keep(new T.BufferGeometry()), count=193;
      const position=new T.BufferAttribute(new Float32Array(count*6),3);
      geometry.setAttribute("position",position);
      const indices=[];for(let i=0;i<count-1;i++){const a=2*i;indices.push(a,a+2,a+1,a+1,a+2,a+3);}
      geometry.setIndex(indices);
      const mesh=new T.Mesh(geometry,demo.keep(new T.MeshBasicMaterial({color,side:T.DoubleSide,toneMapped:false})));
      mesh.frustumCulled=false;mesh.raycast=()=>{};model.add(mesh);
      return points=>{
        mesh.visible=points.length>0;
        const half=F.Display?.aids ? 0.005 : 0.003;
        points.forEach((p,i)=>position.setXYZ(2*i,p[0],p[1]-half,p[2]).setXYZ(2*i+1,p[0],p[1]+half,p[2]));
        position.needsUpdate=true;
      };
    }
    const paths=[waveRibbon(blue),waveRibbon("#ff9da7"),waveRibbon("#aeec8d")];
    const guide=line(8,gold,true), candidate=line(2,blue,true), bonds=line(108,"#93a8b7",true), measure=line(6,"#f3b975",true);
    const edges=line(648,"#466176",true);
    const atlas=new T.Group();model.add(atlas);
    const sitesG=Array.from({length:125},()=>{const m=dotMesh(.012,blue);atlas.add(m);return m;});
    function tag(parent,text,width,height=.13){
      const p=demo.panel(parent,[0,0,0],width,height,480,80);
      p.ctx.fillStyle="#102738";p.ctx.fillRect(0,0,480,80);p.ctx.fillStyle=white;p.ctx.font="bold 45px Arial";
      p.ctx.textAlign="center";p.ctx.fillText(text,240,55,452);p.texture.needsUpdate=true;p.mesh.raycast=()=>{};
      return p.mesh;
    }
    const headingTags=[tag(group,"Reales Gitter",1.08),tag(group,"Reziprokes Gitter",1.17),tag(group,"1/d  →",.48)];
    const axisColors=["#ff9292","#abeb85","#81b9ff"];
    const axes=[false,true].map(reciprocal=>["a","b","c"].map((label,i)=>({
      draw:line(6,axisColors[i],true), tag:tag(model,label+(reciprocal?"*":""),.15,.10)
    })));
    function drawAxes(set,origin,transform,visible){
      set.forEach(({draw,tag:label},i)=>{
        label.visible=visible;
        if(!visible){draw([]);return;}
        const axis=[0,0,0];axis[i]=1;
        const dir=transform(axis),tip=add(origin,dir);
        const side=unit(cross(dir,Math.abs(dir[2])>.25?[0,1,0]:[0,0,1]));
        const base=add(tip,mul(dir,-.15));
        draw([origin,tip,tip,add(base,mul(side,.026)),tip,add(base,mul(side,-.026))]);
        label.position.set(...add(tip,mul(dir,.14)));
      });
    }
    const labelColor=(ctx,color)=>{ctx.fillStyle=color;ctx.strokeStyle=color;};
    let data,buttons=[],help="";
    const controller={group,board,step:0,state:initial(),revision:0,
      get finished(){return this.step===15;},
      get buttons(){return buttons;},
      go(step){this.step=Math.max(0,Math.min(15,step));this.state=initial(this.step);help="";this.refresh();},
      control(id){
        if(id==="next"||id==="back")return this.go(this.step+(id==="next"?1:-1));
        if(id==="reset")return this.go(this.step);
        if(!actions(this.state).some(b=>b[0]===id)&&id!=="play")return;
        command(this.state,id);
        if(id==="predict"&&!this.state.prediction)help="Bestimme erst a, b und c.";else help="";
        this.refresh();
      },
      click(mesh,uv){
        if(mesh===spot&&this.step===0){this.control("spot");return;}
        if(this.step===13&&Number.isInteger(mesh?.userData?.lessonAtom)){
          this.state.element=mesh.userData.lessonAtom%3;this.refresh();return;
        }
        if(mesh!==board.mesh||!uv)return;
        const x=uv.x*board.w,y=(1-uv.y)*board.h;
        const b=buttons.find(b=>x>=b.x&&x<=b.x+b.w&&y>=168&&y<=226);
        if(b)this.control(b.id);
      },
      refresh(){
        this.revision++;
        group.visible=!this.finished;
        for(const obj of demo.freeObjects)obj.visible=this.finished;
        if(this.finished){demo.refresh();buttons=[];F.invalidateHits?.();return;}
        data=sample(this.state);this.draw();this.pose();this.plot();
        F.invalidateHits?.();
      },
      draw(){
        const s=this.state;
        const bg=p=>{p.ctx.fillStyle="#102738";p.ctx.fillRect(0,0,p.w,p.h);};
        const text=(p,value,x,y,size,color=white)=>{p.ctx.font=`${size}px Arial`;p.ctx.fillStyle=color;p.ctx.fillText(value,x,y,p.w-x-15);};
        bg(heading);text(heading,`${s.step+1}/15 · ${title[s.step]}`,24,50,37,gold);heading.texture.needsUpdate=true;
        bg(board);
        const ctx=board.ctx;let row="",y=42;ctx.font="30px Arial";
        for(const word of hints[s.step].split(" ")){const candidate=row?row+" "+word:word;if(ctx.measureText(candidate).width>1344){text(board,row,26,y,30);row=word;y+=34;}else row=candidate;}
        text(board,row,26,y,30);
        if(help)text(board,help,26,150,25,gold);
        const options=[["back","‹ Zurück"],...actions(s),["play",s.running?"Pause":"Weiterlaufen"],["reset","Ausgangslage"],["next",s.step===14?"Freies Experiment ›":"Weiter ›"]];
        const w=(board.w-44)/options.length;
        buttons=options.map(([id,label],i)=>{const x=22+i*w;ctx.fillStyle=id==="next"?"#3e717c":"#254b61";ctx.fillRect(x,168,w-8,58);text(board,label,x+8,205,25);return{id,x,w:w-8};});
        board.texture.needsUpdate=true;
      },
      pose(){
        const s=this.state;
        const {terms,centers,n,transverse,theta,d,I}=data;
        const compare=[9,10,11].includes(s.step), fixed=s.step>=8&&s.step<=12;
        const scale=s.step===3?.046*3/Math.max(3,s.repeat):compare?(s.scale===2?.034:.045):fixed?.056:.074;
        model.position.set(compare?-1.94:-1.18,1.83,-3.28);
        const front=unit(cross(transverse,n));
        const orient=p=>[dot(transverse,p),dot(n,p),dot(front,p)];
        const map=p=>mul(orient(p),scale);
        const crystalRotate=p=>{const a=s.tilt*rad;return [p[0]*Math.cos(a)-p[1]*Math.sin(a),p[0]*Math.sin(a)+p[1]*Math.cos(a),p[2]];};
        const screen=p=>crystalRotate(map(p));
        const frameAngle=theta;const lab=p=>[p[0]*Math.cos(frameAngle)-p[1]*Math.sin(frameAngle),p[0]*Math.sin(frameAngle)+p[1]*Math.cos(frameAngle),p[2]];
        const display=p=>fixed?mul(crystalView(p),scale):lab(screen(p));
        const displayTerms=s.step===13?terms.filter(t=>t.id===motif[s.element].id):terms;
        sites.forEach((m,i)=>{const t=terms[i];m.visible=Boolean(t);if(t){m.position.set(...display(t.p));m.material=mat(s.step===13&&t.id!==motif[s.element].id?"#708494":t.color);}});
        const planeNormal=new T.Vector3(...unit(display(n)));
        planes.forEach((m,i)=>{
          // In the space comparison show just the central section of the family.
          m.visible=[4,5,6,8,9,10,11,13,14].includes(s.step)&&(compare?i===2:s.step===8?i>0&&i<4:true);
          m.scale.setScalar(compare?.64:fixed?.84:1);
          m.position.set(...display(mul(n,(i-2)*d)));
          m.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),planeNormal);
        });
        const L=.82*s.detector/60, outgoing=Math.tan(2*theta)*L;
        // A laboratory frame with incoming +x; the detector is normal to +x.
        face.position.set(L,0,0);face.rotation.y=Math.PI/2;
        face.visible=[0,1,5,6,7,14].includes(s.step)||s.step===12&&s.prediction;
        spot.position.set(L-.009,outgoing,0);spot.visible=face.visible&&(s.step===0||I>.001);
        spot.scale.setScalar(s.step===0?.058:.022+.047*Math.sqrt(I));
        if(s.step>=13)bonds(centers.flatMap((_,i)=>[display(terms[i*3].p),display(terms[i*3+1].p),display(terms[i*3].p),display(terms[i*3+2].p)]));
        else bonds([]);
        if(s.step>=8){
          const dims=lengths(s);
          const corners=centers.flatMap(p=>{
            const result=[];
            for(let v=0;v<8;v++)for(let axis=0;axis<3;axis++)if(!(v&(1<<axis))){
              if(s.step===8&&!s.depth&&(axis===2||v&4))continue;
              const corner=bits=>display(p.map((x,j)=>x+((bits&(1<<j))?0.5:-0.5)*dims[j]));
              result.push(corner(v),corner(v|(1<<axis)));
            }
            return result;
          });edges(corners);
        }else edges([]);
        atlas.visible=compare;
        atlas.position.set(1.72,0,.12);
        headingTags.forEach(t=>{t.visible=compare;});
        headingTags[0].position.set(-1.94,2.63,-3.29);
        headingTags[1].position.set(-.22,2.63,-3.29);
        headingTags[2].position.set(-1.09,2.08,-3.19);
        drawAxes(axes[0],compare?[-.53,-.47,.36]:[-.77,-.58,.42],p=>mul(unit(crystalView(p)),.27),fixed);
        const origin=atlas.position.toArray();
        drawAxes(axes[1],add(origin,[-.41,-.50,.32]),p=>mul(unit(crystalView(p)),.25),compare);
        if(s.step===4&&s.selected){
          const a=lab([.50,0,0]), b=lab([.50,d*scale,0]);
          measure([a,b,lab([.45,0,0]),lab([.55,0,0]),lab([.45,d*scale,0]),lab([.55,d*scale,0])]);
        }else if(s.step===5){
          const upper=lab([0,d*scale,0]), lower=[0,0,0], a=d*scale*Math.sin(theta);
          const k=[Math.cos(2*theta),Math.sin(2*theta),0];
          measure([lower,upper,upper,add(upper,[a,0,0]),upper,add(upper,mul(k,-a))]);
        }else measure([]);
        const mapG=p=>mul(crystalView(p),.93);
        sitesG.forEach((m,i)=>{
          const h=[i%5-2,Math.floor(i/5)%5-2,Math.floor(i/25)-2];m.position.set(...mapG(vector(h,lengths(s))));
          m.material=mat(h.every((v,i)=>v===family(s)[i])?gold:blue);
        });
        const end=add(origin,mapG(data.g));
        candidate(s.step===10?[origin,add(origin,mapG(vector(s.indices)))]:[]);
        guide(atlas.visible?[origin,end]:
          face.visible?[[-.95,0,0],[0,0,0],...(s.step!==0||s.selected?[[0,0,0],spot.position.toArray()]:[])]:[]);
        const picks=[displayTerms[0],displayTerms[Math.floor(displayTerms.length/2)],displayTerms.at(-1)].filter((x,i,a)=>x&&a.indexOf(x)===i);
        const pathsTerms=s.step===5?[{p:[0,0,0]},{p:mul(n,d)}]:picks;
        paths.forEach((draw,i)=>{
          const t=pathsTerms[i];if(!t||![1,2,3,5,6,13,14].includes(s.step)){draw([]);return;}
          const p=lab(screen(t.p)), ray=[Math.cos(2*theta),Math.sin(2*theta),0];
          const points=Array.from({length:193},(_,j)=>wavePoint(p,ray,(j-96)/96*.51,s.time,scale,s.step===2?.053:.028));
          draw(points);
        });
      },
      plot(){
        const s=this.state,p=monitor,ctx=p.ctx;
        ctx.fillStyle="#102738";ctx.fillRect(0,0,p.w,p.h);
        const text=(t,x,y,size=29,c=white)=>{ctx.font=`${size}px Arial`;ctx.fillStyle=c;ctx.fillText(t,x,y,p.w-x-16);};
        const graph=(y,h,curves)=>{
          ctx.strokeStyle="#58788f";ctx.strokeRect(80,y,790,h);
          for(const [fn,color,zero=.5] of curves){ctx.strokeStyle=color;ctx.lineWidth=3;ctx.beginPath();for(let i=0;i<=120;i++){
            const x=80+790*i/120,py=y+h*(zero-.44*fn(i/120));if(i)ctx.lineTo(x,py);else ctx.moveTo(x,py);}ctx.stroke();}
        };
        const wave=([x,y],div)=>(t)=>{const v=tau*(s.time*.65-2*t);return(x*Math.sin(v)+y*Math.cos(v))/div;};
        text(title[s.step],25,53,35,gold);
        if([1,2,6,13,14].includes(s.step)){
          const filtered=data.terms.filter(t=>t.id===motif[s.element].id);
          let series=s.step===14?motif.map(a=>[a.id,amplitude(data.terms.filter(t=>t.id===a.id)),a.c]):
            s.step===13?[[motif[s.element].id,amplitude(filtered),motif[s.element].c]]:
            data.terms.slice(0,[2,6].includes(s.step)?2:1).map((t,i)=>[`Beitrag ${i+1}`,amplitude([t]),i===0?blue:"#ff9da7"]);
          const sum=s.step===13?filtered:data.terms, div=sum.reduce((a,t)=>a+t.weight,0);
          series.push(["Summe",amplitude(sum),gold]);
          series.forEach(([label,z,c],i)=>{const y=80+120*i;text(label,80,y+24,22,c);graph(y+30,64,[[wave(z,div),c]]);});
          if(s.step===13){const cx=662,cy=346,R=96;ctx.strokeStyle="#6b899e";ctx.beginPath();ctx.arc(cx,cy,R,0,tau);ctx.stroke();ctx.strokeStyle=motif[s.element].c;
            for(const t of filtered){ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+R*Math.cos(t.phase),cy-R*Math.sin(t.phase));ctx.stroke();}
            text(`${filtered.length} Beiträge auf dem Phasenrad`,440,480,22);}
          text(`2θ = ${fmt(2*data.theta/rad)}° · normiertes Signal = ${fmt(IValue(),3)}`,26,567,26);
          if(s.step===6)text(`Kristall verdreht: ${s.tilt}° · Detektor fest`,26,592,18,blue);
          if(s.step===14)text("Idealisierte NOCl-Zelle · Gewichte 7/8/17 · keine Messwerte",26,591,18,blue);
        }else if(s.step===3){
          const profile=[];for(let i=0;i<=120;i++){const ratio=.65+.70*i/120;profile.push(intensity(data.terms.map(t=>({...t,phase:tau*dot(mul(data.g,ratio),t.p)}))));}
          graph(115,295,[[t=>profile[Math.round(t*120)],gold,.94]]);
          const cursor=80+790*(s.ratio-.65)/.70;ctx.fillStyle=blue;ctx.fillRect(cursor-2,115,4,295);
          text(`Wiederholungen: ${s.repeat} × ${s.repeat} · Winkelprofil um Bragg`,32,475,27);
          text("Gleiche normierte Skala · endlicher Gitterausschnitt",32,537,25,blue);
        }else if(s.step===10){
          const valid=s.indices.every((v,i)=>v===family(s)[i]);
          text(`Kandidat: ${name(s.indices)}`,43,169,42);
          text(`Nächster Schritt: ${["a*","b*","c*"][s.basis]}`,43,235,31,blue);
          text(s.selected?(valid?"Deckung! Der Reflex ist (110).":"Endpunkte stimmen noch nicht überein."):"Vergleiche beide Vektoren im 3D-Modell.",43,345,30,gold);
          text("g = (Richtung aus − Richtung ein) / λ",43,439,28,blue);
        }else if(s.step===11){
          text(`a / b / c = ${lengths(s).join(" / ")} Å`,40,106,28,blue);
          ctx.strokeStyle="#65859b";ctx.strokeRect(192,135,536,355);
          if(s.scan){const hits=scan(s.scale);labelColor(ctx,gold);for(const [x,y] of hits)ctx.fillRect(460+x*9.55,312-y*8.05,2,2);
            text(`${hits.length} Trefferereignisse · überlagerte 360°-Aufnahme`,38,543,27);}
          else text("Scan starten: gleicher Winkelbereich und Detektor",42,545,26);
        }else if(s.step===12){
          const probes=[families[1],families[2],families[4],families[3]], h=probes[s.probe], truth=cell[s.probe===3?0:s.probe];
          text(`${name(h)}     λ = 0,7107 Å     2θ = ${fmt(angle(h),4)}°`,34,126,34);
          text(s.probe===3?"Kontrolle: a = 2d₂₀₀":"Berechne d; hier entspricht d der Zellkante.",34,207,28,blue);
          text(`Deine Wahl: ${s.answer} Å    ·    a / b / c geprüft: ${s.solved.filter(Boolean).length}/3`,34,300,29);
          if(s.selected)text(s.answer===truth?"Stimmt mit dem Messwinkel überein.":"Noch nicht. Verwende θ = 2θ / 2.",34,377,28,gold);
          if(s.solved.every(Boolean)&&s.check200)text("Jetzt (110) vorhersagen: d⁻² = a⁻² + b⁻²",34,430,26,blue);
          if(s.prediction)text(`${s.guess===1?"Passt":"Nicht ganz"} · (110) liegt bei 2θ = ${fmt(angle(families[0]),3)}°`,34,486,29,gold);
        }else{
          const theta=2*data.theta/rad;
          if(s.step===0)text(s.selected?"Der Fleck liegt auf einer Streurichtung.":"Beginne am gelben Punkt auf dem Detektor.",34,158,31,blue);
          if(s.step===4||s.step===8||s.step===9)text(`${name(family(s))} · ${s.step===4&&!s.selected?"d noch nicht gemessen":`d = ${fmt(data.d)} Å · |g| = ${fmt(norm(data.g),3)} Å⁻¹`}`,34,150,32,blue);
          if(s.step===5){
            text(`Δ/λ = ${fmt(s.ratio)} · 2θ = ${fmt(theta)}°`,34,154,34);text(s.ratio===1?"Bragg: 2d sin θ = λ":"Suche den ganzzahligen Gangunterschied.",34,216,30,gold);
            const pair=[{weight:1,phase:0},{weight:1,phase:tau*s.ratio}];
            text("Summe zweier benachbarter Ebenen",80,295,26,blue);
            graph(315,155,[[wave(amplitude(pair),2),gold]]);
          }
          if(s.step===7){text(`2θ bleibt ${fmt(theta)}°`,34,160,34);text(`Abstand vom Primärstrahl: ${fmt(s.detector*Math.tan(theta*rad),1)} mm`,34,252,31,gold);}
          if(s.step===8)text(s.depth?"Drei Lagen entlang c sichtbar":"Eine Lage – die dritte Richtung fehlt noch",34,262,28);
          if(s.step===9){text(`Zellmaße: ${lengths(s).join(" / ")} Å`,34,262,28);
            text("Farbpaare: a/a* · b/b* · c/c*",34,345,26,blue);
            text("Die Modelle verwenden getrennte Maßstäbe.",34,416,25);}
          text("Mo-Kα · vereinfachtes elastisches Lehrmodell",34,547,25,blue);
        }
        p.texture.needsUpdate=true;
        function IValue(){return s.step===13?intensity(data.terms.filter(t=>t.id===motif[s.element].id)):data.I;}
      },
      tick(seconds){if(this.finished)return;const aids=!!F.Display?.aids;
        if(this.lastAids!==aids){this.lastAids=aids;this.pose();}
        if(!this.state.running)return;this.state.time+=seconds;if(Math.floor(this.state.time*16)===this.frame)return;
        this.frame=Math.floor(this.state.time*16);if([1,2,3,5,6,13,14].includes(this.step))this.pose();if([1,2,5,6,13,14].includes(this.step))this.plot();}
    };
    return controller;
  }
  F.DiffractionLesson={mount,initial,command,actions,sample,scan,angle,intensity,wavePoint,crystalView};
})(window.FKCVR);