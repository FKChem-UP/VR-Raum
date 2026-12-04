"use strict";

(function(F){
  const T=AFRAME.THREE;
  function create(scene){
    const background=new T.Color("#edf0f3"), question=new T.Color("#fafbfc");
    const stage=F.create("a-entity",{},scene);
    const overlay=new T.Group();scene.object3D.add(overlay);
    const floor=new T.GridHelper(16,16,"#aebbc8","#bbcad7");stage.object3D.add(floor);
    F.create("a-entity",{light:{type:"ambient",intensity:.9}},stage);
    F.create("a-entity",{position:"-2 5 6",light:{type:"directional",intensity:.75}},stage);
    let phase=null, saved=null, bragg=null, mirror=null, model=null, variant=null, hiddenH=false;
    function makePanel(w,h,order){
      const texture=new T.Texture();texture.encoding=T.sRGBEncoding;texture.minFilter=T.LinearFilter;texture.generateMipmaps=false;
      const geometry=new T.PlaneGeometry(w,h), material=new T.MeshBasicMaterial({map:texture,depthTest:false,depthWrite:false,toneMapped:false,transparent:true});
      const mesh=new T.Mesh(geometry,material);mesh.visible=false;mesh.renderOrder=order;mesh.raycast=()=>{};overlay.add(mesh);
      let source=null, loaded=false;
      return {set(value){
        if(!value){mesh.visible=false;source=null;loaded=false;return;}
        mesh.position.fromArray(value.pose);mesh.quaternion.fromArray(value.pose,3);mesh.scale.setScalar(value.scale||1);
        if(value.image!==source){
          source=value.image;const expected=source, image=new Image();
          image.onload=()=>{if(source!==expected)return;texture.image=image;texture.needsUpdate=true;loaded=true;mesh.visible=true;};
          image.src=source;
        }
        mesh.visible=loaded;
      },dispose(){source=null;mesh.removeFromParent();geometry.dispose();material.dispose();texture.dispose();}};
    }
    const board=makePanel(1.4,.875,10000), drawing=makePanel(1.8,1.125,10001);
    const hand=document.getElementById("spectator-hand-menu");
    let handImage=null;
    function setHand(value){
      if(!hand)return;
      const next=value?.image||null;
      if(next===handImage)return;
      handImage=next;hand.hidden=!next;
      if(next)hand.src=next;else hand.removeAttribute("src");
    }
    const modelPose=(object,state)=>{if(!state.model)return;object.position.fromArray(state.model);object.quaternion.fromArray(state.model,3);object.scale.setScalar(state.scale);};
    function clearPhase(){
      bragg?.dispose();bragg=null;mirror?.dispose();mirror=null;model?.parentEl?.remove();model=null;variant=null;hiddenH=false;
    }
    function restore(){
      clearPhase();phase=null;stage.object3D.visible=false;board.set(null);drawing.set(null);
      if(saved){if(saved.room?.isConnected)saved.room.object3D.visible=saved.visible;scene.object3D.background=saved.background;saved=null;}
    }
    stage.object3D.visible=false;
    return {update(peer){
      const state=peer?.tutorial;
      setHand(peer?.handMenu);
      if(!state){if(phase)restore();return;}
      if(!saved){const room=document.getElementById("room-root");saved={room,visible:room?.object3D.visible,background:scene.object3D.background};}
      if(saved.room)saved.room.object3D.visible=false;
      stage.object3D.visible=true;floor.visible=state.phase!=="question";
      scene.object3D.background=state.phase==="question"?question:background;
      if(state.phase!==phase&&!(phase==="training"&&state.phase==="structure-practice"))clearPhase();
      phase=state.phase;board.set(state.board);drawing.set(state.drawing);
      if(phase==="bragg"){
        bragg ||= F.Bragg.station(stage);
        if(state.bragg){Object.assign(bragg.state,state.bragg);bragg.update(scene.camera?.getWorldPosition(new T.Vector3()));}
      }else if(phase==="mirror"){
        if(!mirror){mirror=F.MirrorTutorial.station(stage);mirror.board.object3D.visible=false;}
        const body=mirror.root.querySelector(".manip-body")?.object3D;
        if(body){mirror.root.object3D.position.set(0,0,0);modelPose(body,state);}
      }else if(phase==="training"||phase==="structure-practice"){
        if(!model){
          const root=F.create("a-entity",{class:"interactable"},stage);
          model=F.create("a-entity",{class:"manip-body"},root);
          F.create("a-box",{class:"hitbox",visible:false},model);
        }
        modelPose(model.object3D,state);model.object3D.visible=!!state.model;
        if(variant!==state.variant||hiddenH!==state.hideH){
          variant=state.variant;hiddenH=state.hideH;
          model.querySelector(".fkc-spectator-visual")?.remove();
          const visual=F.create("a-entity",{class:"fkc-spectator-visual","fkc-normalize":{targetSize:.7,padding:.06}},model);
          visual.addEventListener("model-loaded",()=>{
            if(hiddenH)visual.object3D.traverse(mesh=>{if(mesh.userData?.fkcAtom?.element==="H")mesh.visible=false;});
          },{once:true});
          F.loadModelVisual(visual,"assets/structures/Co-Produkt1.cif",variant==="tutorial-coordination"?"coordination":"molecule");
        }
      }
    }, clear(){restore();setHand(null);}, dispose(){
      this.clear();board.dispose();drawing.dispose();floor.geometry.dispose();floor.material.dispose();
      stage.remove();overlay.removeFromParent();
    }};
  }
  F.SpectatorTutorial={create};
})(window.FKCVR);