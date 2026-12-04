"use strict";

(function (F) {
  const key = "fkc-display-v1";
  const galleryKey = "fkc-welcome-look-v1";
  const galleryLooks = {
    green: {label:"Porzellan-Grün", wall:"#9aaea8", base:"#b6c2be"},
    red: {label:"Porzellan-Rot", wall:"#b19b98", base:"#c5b6b3"},
    blue: {label:"Porzellan-Blau", wall:"#96a9bb", base:"#b1becb"},
    legacy: {label:"Klassisch · bisherige Gestaltung"}
  };
  const porcelain = "#f8fafb", brass = "#b3a17a";
  const defaults = Object.freeze({room:100, model:100, aids:false});
  const levels = {room:[70,85,100,115,130],model:[80,90,100,115,130]};
  const sanitize = source => ({room:levels.room.includes(source?.room)?source.room:100,
    model:levels.model.includes(source?.model)?source.model:100,aids:source?.aids===true});
  let profile = {...defaults}, original = false, welcomeLook="green";
  try {profile=sanitize(JSON.parse(localStorage.getItem(key)));} catch { /* optional storage */ }
  try {
    const stored=localStorage.getItem(galleryKey);
    if(Object.hasOwn(galleryLooks,stored))welcomeLook=stored;
  } catch { /* optional storage */ }
  const colors = new WeakMap();
  const lightColors = new WeakMap();
  const display = F.Display = {
    get profile(){return {...profile};}, get original(){return original;},
    get aids(){return !original && profile.aids;},
    get welcomeLookLabel(){return galleryLooks[welcomeLook].label;},
    cycleWelcomeLook(){
      const keys=Object.keys(galleryLooks);
      welcomeLook=keys[(keys.indexOf(welcomeLook)+1)%keys.length];
      try {localStorage.setItem(galleryKey,welcomeLook);} catch { /* optional storage */ }
      original=false;this.apply();
    },
    set(name,value){profile=sanitize({...profile,[name]:value});original=false;this.save();},
    cycle(name){const values=levels[name];this.set(name,values[(values.indexOf(profile[name])+1)%values.length]);},
    toggleOriginal(){original=!original;this.apply();},
    reset(){profile={...defaults};original=false;this.save();},
    save(){try {localStorage.setItem(key,JSON.stringify(profile));} catch { /* optional storage */ } this.apply();},
    apply(root=document.getElementById("room-root")){
      if(!root)return;
      const values=original?defaults:profile;
      const look=!original && F.app?.currentId==="welcome" ? galleryLooks[welcomeLook] : null;
      const palette=look?.wall ? {wall:look.wall,base:look.base,porcelain,brass} : null;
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
            if(entry.roughness!==undefined)mat.roughness=alternative===brass ? .68 : alternative===porcelain ? .50 : entry.roughness;
            if(entry.metalness!==undefined)mat.metalness=alternative===brass ? .30 : alternative===porcelain ? 0 : entry.metalness;
            mat.color.multiplyScalar(percent/100);entry.percent=percent;entry.alternative=alternative;
          }
          painted.add(mat);
        }
      };
      root.querySelectorAll("[data-fkc-room-finish]").forEach(el=>{
        const role=el.dataset?.fkcWelcomeMaterial;
        const alternative=palette?.[role]||null;
        const percent=palette ? (role==="porcelain" || role==="brass" ? 100 : values.room*(alternative?1:.70)) : values.room;
        el.object3D.traverse(mesh=>tint(mesh,percent,alternative));
      });
      root.querySelectorAll("[data-fkc-welcome-light]").forEach(el=>{
        const light=el.getObject3D?.("light");if(!light?.color)return;
        if(palette){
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