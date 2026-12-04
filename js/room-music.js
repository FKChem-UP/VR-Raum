"use strict";

(function(F){
  let enabled=false, audio=null, pending=false, retry=false, gapUntil=0;
  const allowed=()=>enabled && F.app?.currentId==="welcome" &&
    !F.Tutorial?.active && !F.getScene()?.components?.["fkc-multiplayer"]?.spectating && !document.hidden;
  function update(time){
    if(!allowed()){if(audio&&!audio.paused)audio.pause();return;}
    if(audio && !audio.paused)return;
    if(pending||retry||time<gapUntil)return;
    if(!audio){
      audio=new Audio();audio.preload="none";audio.src="./assets/audio/beethoven-pathetique-ii.ogg";
      audio.volume=.15;
      audio.addEventListener("ended",()=>{gapUntil=performance.now()+18000;});
    }
    pending=true;
    Promise.resolve(audio.play()).then(()=>{if(!allowed())audio.pause();},()=>{retry=enabled;}).finally(()=>{pending=false;});
  }
  F.RoomMusic={get label(){return enabled?"Ein":"Aus";},
    toggle(){
      enabled=!enabled;retry=false;gapUntil=0;update(performance.now());
    },
    stop(){enabled=false;retry=false;gapUntil=0;audio?.pause();}
  };
  AFRAME.registerComponent("fkc-room-music",{
    tick(time){if(time<(this.next||0))return;this.next=time+250;update(performance.now());},
    remove(){F.RoomMusic.stop();}
  });
})(window.FKCVR);