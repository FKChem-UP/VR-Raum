"use strict";

(function (F) {
  const key = "fkc-display-v1";
  const defaults = Object.freeze({room:100, model:100, aids:false});
  const levels = {room:[70,85,100,115,130],model:[80,90,100,115,130]};
  const sanitize = source => ({room:levels.room.includes(source?.room)?source.room:100,
    model:levels.model.includes(source?.model)?source.model:100,aids:source?.aids===true});
  let profile = {...defaults}, original = false, welcomeLook="off";
  try {profile=sanitize(JSON.parse(localStorage.getItem(key)));} catch { /* optional storage */ }
  const colors = new WeakMap();
  const lightColors = new WeakMap();
  const display = F.Display = {
    get profile(){return {...profile};}, get original(){return original;},
    get aids(){return !original && profile.aids;},
    get welcomeLook(){return welcomeLook;},
    cycleWelcomeLook(){
      welcomeLook=({off:"a",a:"b",b:"off"})[welcomeLook];
      original=false;this.apply();
    },
    set(name,value){profile=sanitize({...profile,[name]:value});original=false;this.save();},
    cycle(name){const values=levels[name];this.set(name,values[(values.indexOf(profile[name])+1)%values.length]);},
    toggleOriginal(){original=!original;this.apply();},
    reset(){profile={...defaults};original=false;welcomeLook="off";this.save();},
    save(){try {localStorage.setItem(key,JSON.stringify(profile));} catch { /* optional storage */ } this.apply();},
    apply(root=document.getElementById("room-root")){
      if(!root)return;
      const values=original?defaults:profile;
      const compare=!original && F.app?.currentId==="welcome" ? welcomeLook : "off";
      const palette={wall:"#9aaea8",porcelain:"#f8fafb",brass:"#b3a17a",base:"#b6c2be"};
      const painted=new Set();
      const labels=root.sceneEl?.components?.["fkc-atom-labels"];
      const tint=(mesh,percent,alternative=null)=>{
        if(!mesh.isMesh)return;
        const material=labels?.active?.mesh===mesh?labels.originalMaterial:mesh.material;
        for(const mat of Array.isArray(material)?material:[material]){
          if(!mat?.color || painted.has(mat))continue;
          // No mutation of shared texture pixels, light sources or element palettes.
          let entry=colors.get(mat);
          if(!entry){if(percent===100&&!alternative)continue;entry={base:mat.color.clone(),percent:100,alternative:null,
            roughness:mat.roughness,metalness:mat.metalness};colors.set(mat,entry);}
          if(entry.percent!==percent||entry.alternative!==alternative){
            if(alternative)mat.color.set(alternative);else mat.color.copy(entry.base);
            if(entry.roughness!==undefined)mat.roughness=alternative===palette.brass?.68:alternative===palette.porcelain?.50:entry.roughness;
            if(entry.metalness!==undefined)mat.metalness=alternative===palette.brass?.30:alternative===palette.porcelain?0:entry.metalness;
            mat.color.multiplyScalar(percent/100);entry.percent=percent;entry.alternative=alternative;
          }
          painted.add(mat);
        }
      };
      root.querySelectorAll("[data-fkc-room-finish]").forEach(el=>{
        const role=el.dataset?.fkcWelcomeMaterial;
        const alternative=compare==="b"?palette[role]||null:null;
        const percent=compare==="a"?70:compare==="b"?(alternative?100:70):values.room;
        el.object3D.traverse(mesh=>tint(mesh,percent,alternative));
      });
      root.querySelectorAll("[data-fkc-welcome-light]").forEach(el=>{
        const light=el.getObject3D?.("light");if(!light?.color)return;
        if(compare==="b"){
          if(!lightColors.has(light)){lightColors.set(light,light.color.clone());light.color.set("#fffefd");}
        }else if(lightColors.has(light)){
          light.color.copy(lightColors.get(light));lightColors.delete(light);
        }
      });
      root.querySelectorAll(".model-visual").forEach(el=>el.object3D.traverse(mesh=>tint(mesh,values.model)));
      const demo=root.querySelector("#fkc-xray-experiment")?.components?.["fkc-xray-demo"];
      demo?.model?.traverse(mesh=>{
        if(mesh.material?.isMeshStandardMaterial && !mesh.material.transparent)tint(mesh,values.model);
      });
      if(demo?.detectorGuides)demo.detectorGuides.material.opacity=values.aids ? 0.80 : 0.48;
      if(demo?.spots)for(const spot of demo.spots){
        const radius=spot.userData.fkcDisplayRadius;
        if(radius)spot.scale.setScalar(radius*(values.aids?1.22:1));
      }
    }
  };
  AFRAME.registerComponent("fkc-display-settings",{
    tick(time){
      if(time<(this.next||0))return;
      this.next=time+400;
      display.apply(); // Covers asynchronously loaded GLB/CIF materials and new variants.
    }
  });
})(window.FKCVR);