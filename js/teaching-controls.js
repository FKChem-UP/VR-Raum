"use strict";

(function(F){
  const client=()=>F.getScene()?.components?.["fkc-multiplayer"];
  const spectator=()=>F.getScene()?.components?.["fkc-spectator"];
  const labels={laser:"Sichtbare Laser",paint:"Malen",hideStudents:"Studierende untereinander verbergen"};
  const teaching=F.Teaching={
    get client(){return client();},
    get vrLeader(){const c=client();return !!(c?.accessToken&&c.leader);},
    locked(key){const c=client();return !!(c?.endpoint&&c.token&&!c.leader&&c.policy?.[key]);},
    label(key,p){return `${labels[key]}: ${key==="hideStudents"?(p?.[key]?"Ein":"Aus"):(p?.[key]?"gesperrt":"frei")}`;},
    async send(source,action,room){
      const token=source?.accessToken||source?.token;
      if(!source?.leader||!token||!source.endpoint||source.leadPending)return false;
      source.leadPending=true;
      try{
        const body={accessToken:token,action,room};
        if(action!=="gather")body.enabled=!source.policy?.[action];
        const r=await fetch(new URL("/lead",source.endpoint),{method:"POST",redirect:"error",signal:AbortSignal.timeout(4000),
          headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
        if(!r.ok)return false;
        source.policy=(await r.json()).policy;return true;
      }catch{return false;}finally{source.leadPending=false;}
    },
    hookDesktop(){
      const panel=document.getElementById("spectator-teaching"), status=document.getElementById("spectator-status");
      panel.addEventListener("click",async e=>{
        const key=e.target.dataset.lead;if(!key)return;
        const s=spectator(), room=F.app.currentId;
        if(key==="gather"&&!window.confirm(`Gruppe nach ${F.app.getConfig(room)?.title||room} holen? Laufende Tutorials bleiben unberührt.`))return;
        const ok=await teaching.send(s,key,room);teaching.renderDesktop(s);
        if(!ok)status.textContent="Leitungsaktion nicht verfügbar.";
      });
    },
    renderDesktop(s){
      const panel=document.getElementById("spectator-teaching");if(!panel)return;
      panel.hidden=!(s?.leader&&s.token);
      if(panel.hidden)return;
      for(const button of panel.querySelectorAll("[data-lead]"))if(button.dataset.lead!=="gather"){
        const text=this.label(button.dataset.lead,s.policy);
        if(button.textContent!==text)button.textContent=text;
      }
    }
  };
  teaching.hookDesktop();
})(window.FKCVR);