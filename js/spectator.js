"use strict";

(function (F) {
  const T = AFRAME.THREE;
  const distances = [0, 0.20, 0.38, 0.57, 1, 1.5, 2.2];
  AFRAME.registerComponent("fkc-spectator", {
    dependencies:["fkc-multiplayer"],
    init() {
      const get = id => document.getElementById(id);
      this.client = this.el.components["fkc-multiplayer"];
      this.toggle = get("spectator-toggle"); this.toolbar = get("spectator-toolbar");
      this.select = get("spectator-person"); this.status = get("spectator-status");
      this.startStatus = get("spectator-start-status"); this.full = get("spectator-fullscreen");
      this.exit = get("spectator-exit"); this.help = get("spectator-help");
      this.view = get("spectator-view");
      this.target = new T.Vector3(); this.rotation = new T.Quaternion();
      this.offset = new T.Vector3(); this.distanceIndex = 0;
      this.updateDistanceLabel();
      this.onView = () => {
        this.distanceIndex=(this.distanceIndex+1)%distances.length;
        this.snap=true;
        this.updateDistanceLabel();
      };
      this.onToggle = () => this.start(); this.onExit = () => this.stop();
      this.onEnterVR = () => { if (this.token || this.auth) this.stop(); };
      this.onSelect = () => {
        this.follow = this.select.value; this.pose = null; this.snap = true; this.next = 0;
        this.presentation?.clear();
        this.request?.abort(); this.request = null;
        this.client.clearModels(); this.client.showPeers([]);
        this.poll();
      };
      this.onFull = async () => {
        try {
          if (document.fullscreenElement) await document.exitFullscreen();
          else await document.documentElement.requestFullscreen();
        } catch { this.status.textContent = "Vollbild nicht verfügbar; alternativ F11 verwenden."; }
      };
      this.toggle.addEventListener("click",this.onToggle); this.exit.addEventListener("click",this.onExit);
      this.select.addEventListener("change",this.onSelect); this.full.addEventListener("click",this.onFull);
      this.view.addEventListener("click",this.onView);
      this.el.addEventListener("enter-vr",this.onEnterVR);
    },
    async post(endpoint, body, signal) {
      return fetch(endpoint,{method:"POST",redirect:"error",signal, headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    },
    async start() {
      const c=this.client;
      if (this.token || this.auth || this.el.is("vr-mode")) return;
      if (c.endpoint || c.accessRequest) {this.startStatus.textContent="Bitte zuerst den eigenen Multiplayer-Beitritt ausschalten.";return;}
      const credentials=c.entryCredentials();
      if(!credentials){this.startStatus.textContent="Bitte die Seite neu laden und den Raum freischalten.";return;}
      let endpoint;
      try {endpoint=c.serverURL("/spectate");} catch {this.startStatus.textContent="Bitte eine gültige Serveradresse eingeben.";return;}
      const auth=this.auth=new AbortController(), timer=setTimeout(()=>auth.abort(),70000);
      this.toggle.disabled=c.button.disabled=true;
      this.startStatus.textContent="Zugang für die Zuschaueransicht wird geprüft …";
      try {
        const response=await this.post(new URL("/access",endpoint),credentials,auth.signal);
        if(this.auth!==auth)return;
        if(!response.ok){this.startStatus.textContent=response.status===401?
          (credentials.leaderCode?"Leitungspasswort oder Raumpasswort falsch.":"Raumpasswort stimmt nicht mit der Serverkonfiguration überein."):
          "Zugang nicht verfügbar. Bitte später erneut versuchen.";return;}
        const {accessToken,leader}=await response.json();
        if(this.auth!==auth||typeof accessToken!=="string")return;
        this.endpoint=endpoint; this.token=accessToken; c.codeInput.value="";
        this.leader=leader===true;F.Teaching?.renderDesktop(this);
        this.originalCamera=document.getElementById("camera");
        this.camera=F.create("a-entity",{camera:{active:true,near:0.03,far:120,fov:72}},this.el);
        const original=this.originalCamera?.object3D;
        if(original){original.getWorldPosition(this.camera.object3D.position);original.getWorldQuaternion(this.camera.object3D.quaternion);}
        c.spectating=true; this.snap=true; this.next=0;
        this.presentation=F.SpectatorTutorial.create(this.el);
        this.toolbar.hidden=false; this.help.hidden=false; document.body.classList.add("fkc-spectating");
        this.startStatus.textContent="";
        this.poll();
      } catch {if(this.auth===auth)this.startStatus.textContent="Server nicht erreichbar.";}
      finally {clearTimeout(timer);if(this.auth===auth){this.auth=null;this.toggle.disabled=c.button.disabled=false;}}
    },
    roster(players) {
      const items=players.map((p,i)=>[p.id,`${p.name || `Headset ${i+1}`}${p.leader?" · Lehrleitung":""} · ${p.tutorial?"Tutorial":F.app.getConfig(p.room)?.title || p.room}`]);
      const key=JSON.stringify(items);
      if(key!==this.rosterKey){
        this.rosterKey=key;
        this.select.replaceChildren(new Option("Person auswählen …",""),...items.map(([id,label])=>new Option(label,id)));
      }
      this.select.value=this.follow || "";
    },
    updateDistanceLabel() {
      this.view.textContent=`Kameraabstand: ${distances[this.distanceIndex].toFixed(2).replace(".",",")} m`;
    },
    async poll() {
      if(!this.token || this.request)return;
      const request=this.request=new AbortController(), timer=setTimeout(()=>request.abort(),3500);
      try {
        const response=await this.post(this.endpoint,{accessToken:this.token,follow:this.follow},request.signal);
        if(this.request!==request)return;
        if(response.status===401){this.stop("Zugang abgelaufen. Bitte erneut verbinden.");return;}
        if(!response.ok)throw new Error("Zuschauerabruf fehlgeschlagen");
        const result=await response.json();
        if(this.request!==request)return;
        this.roster(result.roster);
        this.policy=result.policy;F.Teaching?.renderDesktop(this);
        const peer=result.peers.find(p=>p.id===this.follow);
        if(!peer){
          this.presentation?.clear();
          this.pose=null; this.snap=true; this.client.clearModels(); this.client.showPeers([]);
          this.status.textContent=this.follow?"Person nicht mehr verfügbar. Bitte neu auswählen.":result.roster.length?"Person auswählen.":this.leader?
            "Noch niemand im VR-Modus verbunden. Am Headset nach dem Beitritt VR starten.":
            "Keine Lehrleitung im VR-Modus. Normale Zuschauer können nur der Lehrleitung folgen. Für ein normales Headset mit Leitungspasswort neu starten.";
          return;
        }
        if(F.app.currentId!==result.room){
          this.presentation?.clear();
          this.client.clearModels(); this.client.showPeers([]);
          F.app.changeRoom(result.room); this.snap=true;
        }
        if(F.app.currentId!==result.room)return;
        const c=this.client;
        const visible=peer.tutorial?[peer]:result.peers;
        if(peer.tutorial&&!this.inTutorial)c.clearModels();
        this.inTutorial=!!peer.tutorial;
        c.room=result.room;c.showPeers(visible,this.follow);
        c.remoteAnnotations=visible.flatMap(p=>F.SharedAnnotations.normalize(p.annotations,result.room));
        if(!peer.tutorial)c.receiveModels({self:"spectator",models:result.models});
        F.SharedInk.sync(c.inkDisplays,visible,result.room);
        this.presentation?.update(peer);
        this.pose=peer.head;this.didFollow=true;
        this.status.textContent=`Perspektive: ${peer.profile.name || "Headset"}${peer.tutorial?" · Tutorial":""}`;
      } catch {
        if(this.request===request){this.pose=null;this.snap=true;this.client.clearModels();this.client.showPeers([]);
          this.presentation?.clear();
          this.status.textContent="Keine Verbindung zur Zuschaueransicht. Ist der aktualisierte Server online?";}
      } finally {clearTimeout(timer);if(this.request===request)this.request=null;}
    },
    tick(time,delta) {
      if(!this.token)return;
      if(!this.request && time>=this.next){this.next=time+125;this.poll();}
      if(!this.pose||!this.camera)return;
      const camera=this.camera.object3D, f=this.snap?1:1-Math.exp(-Math.min(delta||0,80)/65);
      this.rotation.fromArray(this.pose,3);
      this.target.fromArray(this.pose);
      const distance=distances[this.distanceIndex];
      this.target.add(this.offset.set(0,distance>0?.11:0,distance).applyQuaternion(this.rotation));
      camera.position.lerp(this.target,f);
      camera.quaternion.slerp(this.rotation,f);
      this.snap=false;
    },
    stop(message="") {
      const c=this.client;
      if(!this.token&&!this.auth)return;
      this.auth?.abort();this.auth=null;this.request?.abort();this.request=null;
      if(this.token){
        fetch(new URL("/presence",this.endpoint),{method:"POST",redirect:"error",keepalive:true,
          headers:{"Content-Type":"application/json"},body:JSON.stringify({accessToken:this.token,leave:true,endSession:true})}).catch(()=>{});
      }
      this.token=this.follow=this.pose=null;this.rosterKey=null;
      this.leader=false;this.policy=null;F.Teaching?.renderDesktop(this);
      this.presentation?.dispose();this.presentation=null;this.inTutorial=false;
      c.clearModels();c.showPeers([]);c.spectating=false;c.room=null;
      this.originalCamera?.setAttribute("camera","active",true);
      this.camera?.remove();this.camera=null;
      this.toggle.disabled=c.button.disabled=false;this.toolbar.hidden=true;
      document.body.classList.remove("fkc-spectating");
      this.startStatus.textContent=message;
      if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
      // Rebuild only on exit to discard the read-only model poses from the presentation.
      const room=F.app.currentId;
      if(room && !this.el.is("vr-mode") && this.didFollow){F.app.currentId=null;F.app.changeRoom(room);}
      this.didFollow=false;
    },
    remove() {
      this.stop(); this.toggle.removeEventListener("click",this.onToggle);this.exit.removeEventListener("click",this.onExit);
      this.select.removeEventListener("change",this.onSelect);this.full.removeEventListener("click",this.onFull);
      this.view.removeEventListener("click",this.onView);
      this.el.removeEventListener("enter-vr",this.onEnterVR);
    }
  });
})(window.FKCVR);